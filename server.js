const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = process.env.PORT || 5000;
const ROOT_DIR = __dirname;

// ==========================================
// 1. DATA STORAGE & AUTHENTICATION (formerly api.js)
// ==========================================
const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const SEED_FILE = path.join(DATA_DIR, 'seed.json');
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');

const USER_RE = /^[A-Za-z0-9_][A-Za-z0-9_. -]{1,31}$/;
const PW_MIN = 10;
const PW_MAX = 128;
const KEY_RE = /^(movie|tv)_\d+$/;
const NATION_RE = /^[A-Za-z]{2,8}$/;
const CATS = ['gl', 'bl', 'normal'];

fs.mkdirSync(DATA_DIR, { recursive: true });

// ==========================================
// GITHUB BACKUP AUTO-SYNC
// ==========================================
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const GITHUB_REPO = (process.env.GITHUB_REPO || '').trim(); // e.g. "username/repo"
const GITHUB_BRANCH = (process.env.GITHUB_BRANCH || '').trim();
const GITHUB_BACKUP_PATH = (process.env.GITHUB_BACKUP_PATH || 'backup.json').trim();
const GITHUB_API_URL = (process.env.GITHUB_API_URL || 'https://api.github.com').trim();

let remoteSha = null;
let syncReady = false;
let pushTimer = null;
let lastPushedContent = '';

function ghRequest(method, endpoint, body) {
  return new Promise((resolve) => {
    if (!GITHUB_TOKEN || !GITHUB_REPO) return resolve({ status: 0 });
    const fullUrl = new URL(`/repos/${GITHUB_REPO}${endpoint}`, GITHUB_API_URL);
    const mod = fullUrl.protocol === 'http:' ? http : https;
    const payload = body ? JSON.stringify(body) : null;
    const req = mod.request(fullUrl, {
      method,
      headers: {
        'User-Agent': 'Vishv-Server',
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        ...(payload ? {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        } : {})
      }
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: data ? JSON.parse(data) : null });
        } catch (e) {
          resolve({ status: res.statusCode, data: null });
        }
      });
    });
    req.on('error', (err) => resolve({ status: 0, err }));
    req.setTimeout(12000, () => { req.destroy(); resolve({ status: 0, timeout: true }); });
    if (payload) req.write(payload);
    req.end();
  });
}

async function fetchFromGitHub() {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return null;
  console.log(`[Backup] Checking GitHub repo ${GITHUB_REPO} for ${GITHUB_BACKUP_PATH}...`);
  const query = GITHUB_BRANCH ? `?ref=${encodeURIComponent(GITHUB_BRANCH)}` : '';
  const res = await ghRequest('GET', `/contents/${GITHUB_BACKUP_PATH}${query}`);
  if (res.status === 200 && res.data && res.data.content) {
    remoteSha = res.data.sha;
    try {
      const decoded = Buffer.from(res.data.content, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed && typeof parsed === 'object') {
        console.log(`[Backup] Successfully pulled backup from GitHub repo (sha: ${remoteSha.slice(0, 7)})`);
        return parsed;
      }
    } catch (e) {
      console.warn('[Backup] Invalid JSON in GitHub backup, keeping local file.');
    }
  } else if (res.status === 404) {
    console.log('[Backup] No existing backup found on GitHub repo. Will create on first change.');
  } else {
    console.warn(`[Backup] Could not fetch GitHub backup (HTTP ${res.status})`);
  }
  return null;
}

async function pushToGitHubNow() {
  if (!GITHUB_TOKEN || !GITHUB_REPO || !syncReady) return;
  const currentContent = JSON.stringify(store, null, 2);
  if (currentContent === lastPushedContent) return;

  // SAFETY GUARD: Do not push empty/wiped store
  if (!store || !store.users || Object.keys(store.users).length === 0) {
    console.warn('[Backup] Aborting push: store is empty.');
    return;
  }

  const body = {
    message: 'Auto-backup store [skip ci]',
    content: Buffer.from(currentContent).toString('base64'),
    ...(remoteSha ? { sha: remoteSha } : {}),
    ...(GITHUB_BRANCH ? { branch: GITHUB_BRANCH } : {})
  };

  const res = await ghRequest('PUT', `/contents/${GITHUB_BACKUP_PATH}`, body);
  if (res.status === 200 || res.status === 201) {
    remoteSha = res.data?.content?.sha || null;
    lastPushedContent = currentContent;
    console.log(`[Backup] Synced store to GitHub repository (sha: ${remoteSha ? remoteSha.slice(0, 7) : 'ok'})`);
  } else if (res.status === 409) {
    // Conflict resolution: fetch latest sha and retry once
    const query = GITHUB_BRANCH ? `?ref=${encodeURIComponent(GITHUB_BRANCH)}` : '';
    const check = await ghRequest('GET', `/contents/${GITHUB_BACKUP_PATH}${query}`);
    if (check.status === 200 && check.data?.sha) {
      remoteSha = check.data.sha;
      body.sha = remoteSha;
      const retry = await ghRequest('PUT', `/contents/${GITHUB_BACKUP_PATH}`, body);
      if (retry.status === 200 || retry.status === 201) {
        remoteSha = retry.data?.content?.sha || null;
        lastPushedContent = currentContent;
        console.log('[Backup] Synced store to GitHub repository after resolving conflict');
      }
    }
  } else {
    console.warn(`[Backup] Push failed (HTTP ${res.status}):`, res.data?.message || 'unknown error');
  }
}

function scheduleGitHubPush() {
  if (!GITHUB_TOKEN || !GITHUB_REPO || !syncReady) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushToGitHubNow().catch((e) => console.error('[Backup] Push error:', e.message));
  }, 4000);
}

async function initGitHubSync() {
  if (!GITHUB_TOKEN || !GITHUB_REPO) {
    syncReady = true;
    return;
  }
  try {
    const remote = await fetchFromGitHub();
    if (remote && remote.users && Object.keys(remote.users).length > 0) {
      store = remote;
      store.users = store.users || {};
      store.entries = store.entries || [];
      store.layouts = store.layouts || {};
      store.titles = store.titles || {};
      lastPushedContent = JSON.stringify(store, null, 2);
      console.log(`[Backup] Active store restored from GitHub (${Object.keys(store.users).length} users, ${store.entries.length} list items)`);
    }
  } catch (err) {
    console.error('[Backup] Init sync error:', err.message);
  } finally {
    syncReady = true;
  }
}

async function flushBackupAndExit(sig) {
  if (pushTimer) {
    clearTimeout(pushTimer);
    await pushToGitHubNow().catch(() => {});
  }
  process.exit(0);
}
process.on('SIGTERM', () => flushBackupAndExit('SIGTERM'));
process.on('SIGINT', () => flushBackupAndExit('SIGINT'));

let store;
function saveStoreLocally() {
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.renameSync(tmp, STORE_FILE);
}
function loadStore() {
  if (GITHUB_TOKEN && GITHUB_REPO) {
    // Database lives strictly on GitHub repo (backup.json). Memory-only on Render.
    let seed = {};
    try { seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); } catch (e) { /* no seed */ }
    store = { users: {}, entries: [], layouts: {}, titles: {} };
    for (const [u, v] of Object.entries(seed.users || {})) store.users[u] = { password: v.password, role: v.role || 'user' };
    store.entries = Array.isArray(seed.entries) ? seed.entries : [];
    store.layouts = seed.layouts || {};
    store.titles = seed.titles || {};
    return;
  }
  // Local offline fallback when GitHub sync is not configured
  try {
    store = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
  } catch (e) {
    let seed = {};
    try { seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); } catch (e2) { /* no seed */ }
    store = { users: {}, entries: [], layouts: {}, titles: {} };
    for (const [u, v] of Object.entries(seed.users || {})) store.users[u] = { password: v.password, role: v.role || 'user' };
    store.entries = Array.isArray(seed.entries) ? seed.entries : [];
    store.layouts = seed.layouts || {};
    store.titles = seed.titles || {};
    saveStoreLocally();
  }
  store.users = store.users || {};
  store.entries = store.entries || [];
  store.layouts = store.layouts || {};
  store.titles = store.titles || {};
}
function saveStore() {
  if (GITHUB_TOKEN && GITHUB_REPO) {
    // No disk write on Render host. Push directly to GitHub repo.
    scheduleGitHubPush();
  } else {
    // Offline local fallback
    saveStoreLocally();
  }
}
loadStore();

let SECRET = process.env.SESSION_SECRET || '';
if (!SECRET) {
  try { SECRET = fs.readFileSync(SECRET_FILE, 'utf8').trim(); } catch (e) { /* create below */ }
  if (!SECRET) {
    SECRET = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, SECRET, { mode: 0o600 });
  }
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(12).toString('base64url').slice(0, 16);
  const N = 32768, r = 8, p = 1;
  const dk = crypto.scryptSync(pw, salt, 64, { N, r, p, maxmem: 132 * N * r * p });
  return `scrypt:${N}:${r}:${p}$${salt}$${dk.toString('hex')}`;
}
function verifyPassword(hash, pw) {
  try {
    const [method, salt, hex] = String(hash).split('$');
    const parts = method.split(':');
    let dk;
    if (parts[0] === 'scrypt') {
      const N = +parts[1], r = +parts[2], p = +parts[3];
      dk = crypto.scryptSync(pw, salt, hex.length / 2, { N, r, p, maxmem: 132 * N * r * p });
    } else if (parts[0] === 'pbkdf2') {
      dk = crypto.pbkdf2Sync(pw, salt, +parts[2], hex.length / 2, parts[1]);
    } else {
      return false;
    }
    const want = Buffer.from(hex, 'hex');
    return dk.length === want.length && crypto.timingSafeEqual(dk, want);
  } catch (e) {
    return false;
  }
}
const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString('hex'));
const fp = (h) => crypto.createHash('sha256').update(h).digest('hex').slice(0, 16);

function sign(s) { return crypto.createHmac('sha256', SECRET).update(s).digest('base64url'); }
function makeCookie(req, user) {
  const payload = Buffer.from(JSON.stringify({ u: user, v: fp(store.users[user].password) })).toString('base64url');
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `vs=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}
const clearCookie = 'vs=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';
function sessionUser(req) {
  const m = /(?:^|;\s*)vs=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const good = sign(payload);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const u = store.users[d.u];
    if (!u || d.v !== fp(u.password)) return null;
    return { username: d.u, role: u.role };
  } catch (e) {
    return null;
  }
}

const fails = new Map();
function locked(key) {
  const f = fails.get(key);
  if (!f) return false;
  f.t = f.t.filter((t) => Date.now() - t < 10 * 60 * 1000);
  if (!f.t.length) fails.delete(key);
  return f.t.length >= 8;
}
function recordFail(key) {
  const f = fails.get(key) || { t: [] };
  f.t.push(Date.now());
  fails.set(key, f);
}

function apiSend(res, code, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(code, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  }, extra || {}));
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { req.destroy(); resolve({}); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const d = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        resolve(d && typeof d === 'object' && !Array.isArray(d) ? d : {});
      } catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}
const text = (d, k, max) => (typeof d[k] === 'string' ? d[k].trim().slice(0, max) : '');
const pwError = (p) => (p.length >= PW_MIN && p.length <= PW_MAX ? null : `Password must be ${PW_MIN}-${PW_MAX} characters`);
const nameTaken = (n) => Object.keys(store.users).some((u) => u.toLowerCase() === n.toLowerCase());

function cleanLayout(d) {
  const items = {};
  const nations = {};
  const rawItems = d && typeof d.items === 'object' && d.items ? d.items : {};
  for (const [k, v] of Object.entries(rawItems).slice(0, 5000)) {
    if (!KEY_RE.test(k) || !v || typeof v !== 'object') continue;
    if (!CATS.includes(v.c) || typeof v.n !== 'string' || !NATION_RE.test(v.n)) continue;
    const row = { c: v.c, n: v.n.toUpperCase() };
    if (Number.isInteger(v.p) && v.p >= 0 && v.p < 100000) row.p = v.p;
    items[k] = row;
  }
  const rawNations = d && typeof d.nations === 'object' && d.nations ? d.nations : {};
  for (const cat of CATS) {
    if (!Array.isArray(rawNations[cat])) continue;
    const out = [];
    for (const n of rawNations[cat].slice(0, 300)) {
      if (typeof n === 'string' && NATION_RE.test(n) && !out.includes(n.toUpperCase())) out.push(n.toUpperCase());
    }
    nations[cat] = out;
  }
  return { items, nations };
}

const findEntry = (user, t, i) => store.entries.find((e) => e.user === user && e.media_type === t && e.tmdb_id === i);
const byUpdated = (a, b) => String(b.updated || '').localeCompare(String(a.updated || ''));

async function apiHandle(req, res, pathname) {
  const method = req.method;
  const me = sessionUser(req);
  const needAuth = () => { if (!me) { apiSend(res, 401, { error: 'Not authenticated' }); return false; } return true; };
  const needHost = () => {
    if (!needAuth()) return false;
    if (me.role !== 'host') { apiSend(res, 403, { error: 'Hosts only' }); return false; }
    return true;
  };
  let m;

  if (method === 'POST' && pathname === '/api/login') {
    const d = await readBody(req);
    const u = d.username, p = d.password;
    if (typeof u !== 'string' || typeof p !== 'string' || u.length > 64 || p.length > 256) return apiSend(res, 401, { error: 'Invalid credentials' });
    const key = (req.socket.remoteAddress || '') + '|' + u.toLowerCase();
    if (locked(key)) return apiSend(res, 429, { error: 'Too many wrong attempts. Try again in a few minutes.' });
    const row = Object.prototype.hasOwnProperty.call(store.users, u) ? store.users[u] : null;
    const ok = verifyPassword(row ? row.password : DUMMY_HASH, p) && !!row;
    if (!ok) { recordFail(key); return apiSend(res, 401, { error: 'Invalid credentials' }); }
    fails.delete(key);
    return apiSend(res, 200, { username: u, role: row.role }, { 'Set-Cookie': makeCookie(req, u) });
  }
  if (method === 'POST' && pathname === '/api/logout') return apiSend(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
  if (method === 'GET' && pathname === '/api/me') {
    if (!me) return apiSend(res, 401, { error: 'Not authenticated' });
    return apiSend(res, 200, me);
  }

  if (method === 'POST' && pathname === '/api/change-password') {
    if (!needAuth()) return;
    const p = text(await readBody(req), 'password', 1000);
    const err = pwError(p);
    if (err) return apiSend(res, 400, { error: err });
    store.users[me.username].password = hashPassword(p);
    saveStore();
    return apiSend(res, 200, { ok: true }, { 'Set-Cookie': makeCookie(req, me.username) });
  }
  if (method === 'POST' && pathname === '/api/change-username') {
    if (!needAuth()) return;
    const nu = text(await readBody(req), 'username', 64);
    if (!USER_RE.test(nu)) return apiSend(res, 400, { error: 'Username: 2-32 chars, letters, numbers, space . _ - only' });
    if (nu === me.username) return apiSend(res, 200, { username: nu, role: me.role });
    if (nameTaken(nu)) return apiSend(res, 409, { error: 'Username already taken' });
    const old = me.username;
    store.users[nu] = store.users[old];
    delete store.users[old];
    store.entries.forEach((e) => { if (e.user === old) e.user = nu; });
    if (store.layouts[old]) { store.layouts[nu] = store.layouts[old]; delete store.layouts[old]; }
    if (store.titles[old]) { store.titles[nu] = store.titles[old]; delete store.titles[old]; }
    saveStore();
    return apiSend(res, 200, { username: nu, role: me.role }, { 'Set-Cookie': makeCookie(req, nu) });
  }

  // user management (hosts)
  if (pathname === '/api/users' && method === 'GET') {
    if (!needHost()) return;
    const list = Object.entries(store.users).map(([username, v]) => ({ username, role: v.role }));
    list.sort((a, b) => (a.role === b.role ? a.username.localeCompare(b.username) : a.role === 'host' ? -1 : 1));
    return apiSend(res, 200, list);
  }
  if (pathname === '/api/users' && method === 'POST') {
    if (!needHost()) return;
    const d = await readBody(req);
    const u = text(d, 'username', 64), p = text(d, 'password', 1000);
    if (!USER_RE.test(u)) return apiSend(res, 400, { error: 'Username: 2-32 chars, letters, numbers, space . _ - only' });
    const err = pwError(p);
    if (err) return apiSend(res, 400, { error: err });
    if (Object.keys(store.users).length >= 50) return apiSend(res, 400, { error: 'User limit reached (50)' });
    if (nameTaken(u)) return apiSend(res, 409, { error: 'Username already exists' });
    store.users[u] = { password: hashPassword(p), role: 'user' };
    saveStore();
    return apiSend(res, 201, { username: u, role: 'user' });
  }
  if ((m = /^\/api\/users\/([^/]+)\/password$/.exec(pathname)) && method === 'POST') {
    if (!needHost()) return;
    const name = decodeURIComponent(m[1]);
    const p = text(await readBody(req), 'password', 1000);
    const err = pwError(p);
    if (err) return apiSend(res, 400, { error: err });
    if (!Object.prototype.hasOwnProperty.call(store.users, name)) return apiSend(res, 404, { error: 'User not found' });
    store.users[name].password = hashPassword(p);
    saveStore();
    return apiSend(res, 200, { ok: true, username: name }, name === me.username ? { 'Set-Cookie': makeCookie(req, name) } : {});
  }
  if ((m = /^\/api\/users\/([^/]+)$/.exec(pathname)) && method === 'DELETE') {
    if (!needHost()) return;
    const name = decodeURIComponent(m[1]);
    const row = Object.prototype.hasOwnProperty.call(store.users, name) ? store.users[name] : null;
    if (!row) return apiSend(res, 404, { error: 'User not found' });
    if (row.role === 'host') return apiSend(res, 403, { error: 'Cannot remove a host' });
    delete store.users[name];
    store.entries = store.entries.filter((e) => e.user !== name);
    delete store.layouts[name];
    delete store.titles[name];
    saveStore();
    return apiSend(res, 200, { ok: true });
  }
  if (pathname === '/api/allusers' && method === 'GET') {
    if (!needAuth()) return;
    return apiSend(res, 200, Object.keys(store.users).sort());
  }

  // My List
  if (pathname === '/api/my' && method === 'GET') {
    if (!needAuth()) return;
    return apiSend(res, 200, store.entries.filter((e) => e.user === me.username).sort(byUpdated));
  }
  if ((m = /^\/api\/my\/user\/([^/]+)$/.exec(pathname)) && method === 'GET') {
    if (!needAuth()) return;
    const name = decodeURIComponent(m[1]);
    if (!Object.prototype.hasOwnProperty.call(store.users, name)) return apiSend(res, 200, []);
    return apiSend(res, 200, store.entries.filter((e) => e.user === name).sort(byUpdated));
  }
  if ((m = /^\/api\/my\/(movie|tv)\/(\d{1,15})$/.exec(pathname))) {
    if (!needAuth()) return;
    const t = m[1], i = Number(m[2]);
    if (method === 'GET') return apiSend(res, 200, findEntry(me.username, t, i) || {});
    if (method === 'POST') {
      const d = await readBody(req);
      const cur = findEntry(me.username, t, i);
      const row = cur ? Object.assign({}, cur) : { user: me.username, media_type: t, tmdb_id: i, title: '', poster: '', watchlist: 0, watched: 0, rating: null, review: '' };
      if ('title' in d) row.title = text(d, 'title', 300);
      if ('poster' in d) { const p = text(d, 'poster', 200); row.poster = /^\/[A-Za-z0-9._-]+$/.test(p) ? p : ''; }
      for (const k of ['watchlist', 'watched']) if (k in d) row[k] = d[k] ? 1 : 0;
      if ('rating' in d) {
        const r = d.rating;
        if (r === null) row.rating = null;
        else if (Number.isInteger(r) && r >= 1 && r <= 10) row.rating = r;
        else return apiSend(res, 400, { error: 'Rating must be 1-10' });
      }
      if ('review' in d) row.review = text(d, 'review', 5000);
      if (d.watched && !d.watchlist) row.watchlist = 0;
      else if (d.watchlist && !d.watched) row.watched = 0;
      row.updated = new Date().toISOString().replace('T', ' ').slice(0, 19);
      if (!row.watchlist && !row.watched && row.rating == null && !row.review) {
        store.entries = store.entries.filter((e) => !(e.user === me.username && e.media_type === t && e.tmdb_id === i));
      } else if (cur) {
        Object.assign(cur, row);
      } else {
        store.entries.push(row);
      }
      saveStore();
      return apiSend(res, 200, row);
    }
  }
  if ((m = /^\/api\/layout\/([^/]+)$/.exec(pathname)) && method === 'GET') {
    if (!needAuth()) return;
    const name = decodeURIComponent(m[1]);
    return apiSend(res, 200, cleanLayout(Object.prototype.hasOwnProperty.call(store.layouts, name) ? store.layouts[name] : {}));
  }
  if (pathname === '/api/layout' && method === 'POST') {
    if (!needAuth()) return;
    store.layouts[me.username] = cleanLayout(await readBody(req));
    saveStore();
    return apiSend(res, 200, { ok: true });
  }
  if (pathname === '/api/list-titles' && method === 'GET') {
    if (!needAuth()) return;
    return apiSend(res, 200, store.titles);
  }
  if (pathname === '/api/list-titles' && method === 'POST') {
    if (!needAuth()) return;
    const d = await readBody(req);
    const target = text(d, 'username', 64) || me.username;
    const title = text(d, 'title', 60);
    if (target !== me.username && me.role !== 'host') return apiSend(res, 403, { error: 'Only the owner or a host can rename this list' });
    if (!title) return apiSend(res, 400, { error: 'Title cannot be empty' });
    if (!Object.prototype.hasOwnProperty.call(store.users, target)) return apiSend(res, 404, { error: 'User not found' });
    store.titles[target] = title;
    saveStore();
    return apiSend(res, 200, { username: target, title });
  }
  return apiSend(res, 404, { error: 'Not found' });
}

// ==========================================
// 2. TMDB PROXY WITH DOH (formerly tmdbproxy.js)
// ==========================================
const TMDB_HOSTS = (process.env.TMDB_UPSTREAM || 'https://api.themoviedb.org,https://api.tmdb.org').split(',').map((h) => h.trim()).filter(Boolean);
const TMDB_PATH_RE = /^\/3\/[A-Za-z0-9_\/-]{1,120}$/;
const TMDB_TTL = 5 * 60 * 1000, TMDB_MAX = 500, TMDB_TIMEOUT = 8000;
const tmdbCache = new Map();
let tmdbGoodHost = TMDB_HOSTS[0];

let cachedTmdbKey = null;
function tmdbKey() {
  if (process.env.TMDB_API_KEY) return process.env.TMDB_API_KEY.trim();
  if (cachedTmdbKey) return cachedTmdbKey;
  try {
    const m = /VITE_TMDB_READ_API_KEY:\s*'([^']+)'/.exec(fs.readFileSync(path.join(ROOT_DIR, 'config.js'), 'utf8'));
    if (m) { cachedTmdbKey = m[1]; return cachedTmdbKey; }
  } catch (e) { /* no config.js */ }
  return '';
}

const DOH = (process.env.DOH_URLS || 'https://1.1.1.1/dns-query,https://8.8.8.8/resolve').split(',').map((h) => h.trim()).filter(Boolean);
const tmdbIpCache = new Map();
function getText(urlStr, opts) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const lib = u.protocol === 'http:' ? http : https;
    const req = lib.request({ protocol: u.protocol, hostname: opts.ip || u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443), path: u.pathname + u.search, method: 'GET',
      headers: Object.assign({ Host: u.host }, opts.headers || {}), servername: u.hostname, timeout: opts.timeout || TMDB_TIMEOUT }, (r) => {
      const ch = []; r.on('data', (d) => ch.push(d)); r.on('end', () => resolve({ status: r.statusCode, body: Buffer.concat(ch).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject); req.end();
  });
}
async function resolveDoh(hostname) {
  const hit = tmdbIpCache.get(hostname);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return hit.ip;
  for (const d of DOH) {
    try {
      const r = await getText(d + (d.includes('?') ? '&' : '?') + 'name=' + encodeURIComponent(hostname) + '&type=A', { headers: { Accept: 'application/dns-json' }, timeout: 4000 });
      const a = (JSON.parse(r.body).Answer || []).find((x) => x.type === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(x.data));
      if (a) { tmdbIpCache.set(hostname, { t: Date.now(), ip: a.data }); return a.data; }
    } catch (e) { /* try next resolver */ }
  }
  return '';
}
async function fetchUpstream(url, headers) {
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(TMDB_TIMEOUT) });
    return { status: r.status, body: await r.text() };
  } catch (e) {
    const ip = await resolveDoh(new URL(url).hostname);
    if (!ip) throw e;
    return getText(url, { ip, headers });
  }
}

async function tmdbHandle(req, res, pathname, search, user) {
  const send = (code, body, extra) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=60' }, extra)); res.end(body); };
  if (req.method !== 'GET') return send(405, '{"error":"GET only"}');
  if (!user) return send(401, '{"error":"Not authenticated"}');
  const p = pathname.slice('/tmdb'.length);
  if (!TMDB_PATH_RE.test(p) || p.includes('..')) return send(400, '{"error":"Bad path"}');
  const key = tmdbKey();
  if (!key) return send(500, '{"error":"TMDB key not configured"}');
  const q = new URLSearchParams(search);
  q.delete('api_key');
  q.sort();
  const ck = p + '?' + q.toString();
  const hit = tmdbCache.get(ck);
  if (hit && Date.now() - hit.t < TMDB_TTL) return send(200, hit.body);
  const headers = { Accept: 'application/json' };
  if (key.split('.').length === 3) headers.Authorization = 'Bearer ' + key; else q.set('api_key', key);
  let last = 'unreachable';
  for (const host of [tmdbGoodHost].concat(TMDB_HOSTS.filter((h) => h !== tmdbGoodHost))) {
    try {
      const r = await fetchUpstream(host + p + '?' + q.toString(), headers);
      const body = r.body;
      tmdbGoodHost = host;
      if (r.status >= 200 && r.status < 300) {
        if (tmdbCache.size >= TMDB_MAX) tmdbCache.delete(tmdbCache.keys().next().value);
        tmdbCache.set(ck, { t: Date.now(), body });
      }
      return send(r.status, body);
    } catch (e) { last = e && e.name || 'error'; }
  }
  return send(502, JSON.stringify({ error: 'Could not reach TMDB: ' + last }));
}

// ==========================================
// 3. HTTP / STATIC ASSET SERVER
// ==========================================
const assetCache = new Map();
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json',
  '.manifest': 'application/manifest+json'
};

const PRIVATE = /^\/(data|tools|node_modules|api\.js|tmdbproxy\.js|server\.js|package(-lock)?\.json|Dockerfile|docker-compose\.yml|nginx\.conf|Start (Cinecat|Vishv)\.bat)(\/|$)|\/\./i;

const server = http.createServer((req, res) => {
  let rawPath = '/';
  try { rawPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { /* bad url */ }
  if (rawPath === '/health' || rawPath === '/ping') {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', 'Content-Length': 2 });
    res.end(req.method === 'HEAD' ? undefined : 'ok');
    return;
  }
  if (rawPath.startsWith('/api/')) {
    apiHandle(req, res, rawPath).catch((err) => {
      console.error(err);
      if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json' }); }
      res.end('{"error":"Server error"}');
    });
    return;
  }
  if (rawPath.startsWith('/tmdb/')) {
    const u = new URL(req.url, 'http://x');
    tmdbHandle(req, res, rawPath, u.search, sessionUser(req)).catch(() => { if (!res.headersSent) res.writeHead(502); res.end(); });
    return;
  }
  if (PRIVATE.test(rawPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
    return;
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(ROOT_DIR, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    filePath = path.join(ROOT_DIR, 'index.html');
  }

  if (filePath === path.join(ROOT_DIR, 'index.html') && !sessionUser(req)) {
    filePath = path.join(ROOT_DIR, 'login.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const headers = {
      'Content-Type': contentType,
      'Last-Modified': stats.mtime.toUTCString(),
      'X-Content-Type-Options': 'nosniff'
    };

    const PATCHED = /(C3Ofsrdw|C_iCp_P7|D0Y_1tJn|MF2rT9FS|DbVmSNgT|8PmlFeL0|BBFyO70m|0\.ChOePweS|app\.CWCSfFc9|vs[A-Z][A-Za-z]*|\d+\.vs)\.js$/;
    if (PATCHED.test(filePath)) {
      headers['Cache-Control'] = 'no-cache';
    } else if (filePath.includes('_app' + path.sep + 'immutable')) {
      headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    } else if (filePath.endsWith('config.js') || filePath.endsWith('index.html') || filePath.endsWith('login.html') || /vs-native\.css$/.test(filePath)) {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    } else {
      headers['Cache-Control'] = 'public, max-age=86400';
    }

    const acceptEncoding = req.headers['accept-encoding'] || '';
    const isCompressible = /^(text\/|application\/javascript|application\/json|image\/svg\+xml)/.test(contentType);

    // High performance memory cache for files under 3MB
    if (stats.size < 3 * 1024 * 1024) {
      let cached = assetCache.get(filePath);
      if (!cached || cached.mtime !== stats.mtimeMs) {
        const raw = fs.readFileSync(filePath);
        const gz = isCompressible ? zlib.gzipSync(raw, { level: 6 }) : null;
        cached = { mtime: stats.mtimeMs, raw, gz };
        assetCache.set(filePath, cached);
      }
      if (isCompressible && acceptEncoding.includes('gzip') && cached.gz) {
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = cached.gz.length;
        res.writeHead(200, headers);
        res.end(cached.gz);
        return;
      }
      headers['Content-Length'] = cached.raw.length;
      res.writeHead(200, headers);
      res.end(cached.raw);
      return;
    }

    if (isCompressible && acceptEncoding.includes('gzip')) {
      headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      fs.createReadStream(filePath).pipe(zlib.createGzip()).pipe(res);
    } else {
      headers['Content-Length'] = stats.size;
      res.writeHead(200, headers);
      fs.createReadStream(filePath).pipe(res);
    }
  });
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error('\n   ERROR: port ' + PORT + ' is already in use by an OLD server, so this new version did NOT start.');
    console.error('   Close every old Vishv/Node window (or run: taskkill /F /IM node.exe), then start again.\n');
    process.exit(1);
  }
  throw err;
});

if (require.main === module) {
  server.listen(PORT, async () => {
    console.log(`\n========================================`);
    console.log(`   Vishv Server Running`);
    console.log(`   URL: http://localhost:${PORT}`);
    console.log('   Build: v25 (Vishv, fast cache, login gate, My List, Top 250).');
    console.log(`   Mode: SPA (SvelteKit Production Assets)`);
    if (GITHUB_TOKEN && GITHUB_REPO) {
      console.log(`   GitHub Auto-Sync: Active (${GITHUB_REPO})`);
    } else {
      console.log(`   GitHub Auto-Sync: Off (set GITHUB_TOKEN & GITHUB_REPO to enable)`);
    }
    console.log(`========================================\n`);

    await initGitHubSync();
  });
}

module.exports = {
  server,
  handle: apiHandle,
  sessionUser,
  tmdbHandle
};
