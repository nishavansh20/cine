/* My List page (Vishv list logic, in the site's own style). Hand-written node module. */
import{Dt as push,Et as pop,V as tpl,z as append,st as effect}from"../chunks/BpaIgoJf.js";
import{c as showModal}from"../chunks/CNxN1_lr.js";
import{api,esc,getMe,onMe,loadMe,tmdb,IMG,SVG,play,toggleBm,cardBtns}from"../chunks/vsCore.js";

function start(page) {
  var ME = getMe();
  var ICON = { user: SVG.user, check: SVG.check, list: SVG.list, trash: SVG.trash, edit: SVG.edit, eye: SVG.checkCircle };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var VIEW = null, FILTER = 'all', DATA = {}, USERS = [], TITLES = {}, LAYOUTS = {};
  var DETECTED = {}, CATNAT = { gl: '', bl: '', normal: '' }, GTOK = 0, GCTX = null, DRAG = null, SAVING = false, SAVE_AGAIN = false;
  var LCATS = [['gl', "Girls' Love"], ['bl', "Boys' Love"], ['normal', 'Normal Movies and Series']];
  var LCAT_RE = {
    bl: /boys'?\s?love|^bl$|yaoi|gay (romance|relationship)/i,
    gl: /girls'?\s?love|^gl$|^yuri$|lesbian (romance|relationship)/i
  };
  var alive = true, FRESH = true, FT = 0; // cards play the reveal animation only after a tab/filter change, not on every redraw
  // Paint the final list. An identical repaint is skipped so the reveal animation is not restarted or cut short.
  function paint(area, html, hasCards) {
    if (area._h === html && !DRAG && !area.querySelector('.gone, .dragging')) return;
    area._h = html; area.innerHTML = html;
    // FRESH lasts 1 s so a quick second paint (the page draws twice on load) still animates, then later redraws stay still.
    if (hasCards) { area.classList.toggle('vs-still', !FRESH); if (FRESH) { clearTimeout(FT); FT = setTimeout(function () { FRESH = false; }, 1000); } }
  }
  function msg(area, html) { area._h = null; area.innerHTML = html; }
  function flash(msg) { var st = $('#vs-stat', page); if (st) st.textContent = msg; }
  function modalEl() { return null; }

  var lkey = function (x) { return x.media_type + '_' + x.tmdb_id; };
  function nationName(c) {
    if (!c || c === 'ZZ') return 'Unknown nation';
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) || c; } catch (e) { return c; }
  }
  function labelOf(u) { return TITLES[u] || (u === ME.username ? 'My List' : u + "'s List"); }

  function renderPage() {
    if (!ME) return;
    Promise.all([
      api('/api/allusers'),
      api('/api/list-titles').catch(function () { return {}; }),
      loadData(VIEW || ME.username)
    ]).then(function (r) {
      USERS = r[0]; TITLES = r[1] || {};
      if (!VIEW || USERS.indexOf(VIEW) < 0) { VIEW = ME.username; return loadData(VIEW); }
    }).then(drawShell).catch(function (err) {
      page.innerHTML = '<div class="vs-wrap"><div class="vs-msg">' + esc(err.message) + '</div></div>';
    });
  }
  function loadData(u) {
    var p = u === ME.username ? api('/api/my') : api('/api/my/user/' + encodeURIComponent(u));
    return p.then(function (d) { DATA[u] = Array.isArray(d) ? d : []; });
  }
  function drawShell() {
    var order = [ME.username].concat(USERS.filter(function (u) { return u !== ME.username; }));
    var tabs = order.map(function (u) { return '<button type="button" data-user="' + esc(u) + '" class="vs-tab' + (u === VIEW ? ' on' : '') + '">' + esc(labelOf(u)) + '</button>'; }).join('');
    page.innerHTML =
      '<div class="vs-wrap enter-up"><h1 class="vs-title">My List</h1><div class="vs-tabs">' + tabs + '</div>' +
      '<div class="vs-lhead"><h2>' + esc(labelOf(VIEW)) + ' <small>@' + esc(VIEW) + '</small></h2>' + (VIEW === ME.username || ME.role === 'host' ? '<button type="button" class="vs-btn sm" data-act="rename">' + ICON.edit + 'Rename list</button>' : '') + '</div>' +
      '<div class="vs-filters">' + [['all', 'All items'], ['watchlist', 'Wishlist'], ['watched', 'Watched']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" class="vs-tab' + (FILTER === f[0] ? ' on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div id="vs-items"></div></div>';
    renderItems();
  }
  function card(x, edit, i) {
    var mine = ME && VIEW === ME.username, todo = mine && x.watchlist && !x.watched;
    return '<div class="vs-card go' + (todo ? ' wl' : '') + '" tabindex="0" role="button" data-k="' + lkey(x) + '" style="--i:' + Math.min(i || 0, 14) + '"' + (edit ? ' draggable="true"' : '') + '>' +
      '<div class="vs-poster">' +
      cardBtns({ done: todo, id: x.tmdb_id }) +
      '<img ' + (edit ? 'draggable="false" ' : '') + 'loading="lazy" src="' + (x.poster ? IMG + esc(x.poster) : '') + '" alt=""></div>' +
      '<div class="vs-ct"><div class="vs-cn">' + esc(x.title) + '</div><small>' + (x.media_type === 'tv' ? 'Series' : 'Movie') + '</small></div></div>';
  }
  function renderItems() {
    var area = $('#vs-items', page); if (!area) return;
    var data = DATA[VIEW] || [];
    var wl = data.filter(function (x) { return x.watchlist && !x.watched; });
    var wd = data.filter(function (x) { return x.watched; });
    if (FILTER === 'watchlist') { renderGrouped(area, wl, 'Wishlist', 'No wishlist titles yet.'); return; }
    if (FILTER === 'watched') { renderGrouped(area, wd, 'Watched', 'No watched titles yet.'); return; }
    area.dataset.edit = '0';
    var sec = function (t, a) { return a.length ? '<h3 class="vs-h">' + t + '<small>' + a.length + '</small></h3><div class="vs-grid">' + a.map(function (x, i) { return card(x, false, i); }).join('') + '</div>' : ''; };
    var h = (sec('Wishlist', wl) + sec('Watched', wd));
    if (h) paint(area, h, true); else msg(area, '<div class="vs-msg">Nothing saved yet. Open a title and use the Wishlist or Watched button.</div>');
  }

  function ensureLayout(user) {
    if (LAYOUTS[user]) return Promise.resolve(LAYOUTS[user]);
    return api('/api/layout/' + encodeURIComponent(user)).then(function (j) {
      return (LAYOUTS[user] = { items: j.items || {}, nations: j.nations || {} });
    }).catch(function () { return { items: {}, nations: {}, _nosave: true }; });
  }
  function detectOne(x) {
    return tmdb('/' + x.media_type + '/' + x.tmdb_id, 'append_to_response=keywords').then(function (d) {
      var kw = d.keywords || {};
      var names = ((x.media_type === 'tv' ? kw.results : kw.keywords) || []).map(function (k) { return k.name || ''; });
      var nb = names.filter(function (k) { return LCAT_RE.bl.test(k); }).length;
      var ng = names.filter(function (k) { return LCAT_RE.gl.test(k); }).length;
      var c = (nb || ng) ? (ng > nb ? 'gl' : 'bl') : 'normal';
      var n = String((d.origin_country || [])[0] || ((d.production_countries || [])[0] || {}).iso_3166_1 || 'ZZ').toUpperCase();
      if (!/^[A-Z]{2,8}$/.test(n)) n = 'ZZ';
      return { c: c, n: n };
    });
  }
  function detectMissing(need, onProgress) {
    var i = 0, done = 0;
    function worker() {
      if (i >= need.length) return Promise.resolve();
      var x = need[i++];
      return detectOne(x).then(function (r) { DETECTED[lkey(x)] = r; }, function () { /* retry next time */ }).then(function () { onProgress(++done, need.length); return worker(); });
    }
    var ws = []; for (var w = 0; w < Math.min(6, need.length); w++) ws.push(worker());
    return Promise.all(ws);
  }
  function metaOf(L, x) { return L.items[lkey(x)] || DETECTED[lkey(x)] || { c: 'normal', n: 'ZZ' }; }
  function buildCats(items, L) {
    var by = { gl: [], bl: [], normal: [] };
    items.forEach(function (x, i) {
      var m = metaOf(L, x), c = by[m.c] ? m.c : 'normal';
      by[c].push({ x: x, i: i, p: typeof m.p === 'number' ? m.p : 1e9, n: m.n || 'ZZ' });
    });
    var out = {};
    LCATS.forEach(function (lc) {
      var cat = lc[0], list = by[cat].sort(function (a, b) { return a.p - b.p || a.i - b.i; }), counts = {};
      list.forEach(function (o) { counts[o.n] = (counts[o.n] || 0) + 1; });
      var nations = Object.keys(counts).sort(function (a, b) { return nationName(a).localeCompare(nationName(b)); });
      if (CATNAT[cat] && !counts[CATNAT[cat]]) CATNAT[cat] = '';
      out[cat] = {
        all: list.map(function (o) { return o.x; }),
        shown: list.filter(function (o) { return !CATNAT[cat] || o.n === CATNAT[cat]; }).map(function (o) { return o.x; }),
        nations: nations, counts: counts
      };
    });
    return out;
  }
  function catBlock(cat, label, c, edit) {
    if (!c.all.length && !edit) return '';
    var sel = c.nations.length ? '<label class="vs-sort">Sort by nation <select data-cat="' + cat + '"><option value="">All nations (' + c.all.length + ')</option>' +
      c.nations.map(function (n) { return '<option value="' + esc(n) + '"' + (CATNAT[cat] === n ? ' selected' : '') + '>' + esc(nationName(n)) + ' (' + c.counts[n] + ')</option>'; }).join('') + '</select></label>' : '';
    return '<section class="vs-cat" data-cat="' + cat + '"><div class="vs-cat-h"><span>' + esc(label) + '</span><small>' + (CATNAT[cat] ? c.shown.length + ' of ' + c.all.length : c.all.length) + '</small>' + sel + '</div>' +
      (c.shown.length ? '<div class="vs-grid">' + c.shown.map(function (x, i) { return card(x, edit, i); }).join('') + '</div>'
        : '<div class="vs-empty">Nothing here yet.' + (edit ? ' Drag a title here to move it into this category.' : '') + '</div>') + '</section>';
  }
  function renderGrouped(area, items, title, emptyMsg) {
    var tok = ++GTOK;
    if (!items.length) { area.dataset.edit = '0'; msg(area, '<div class="vs-msg">' + emptyMsg + '</div>'); return; }
    var user = VIEW, isMe = user === ME.username;
    var stale = function () { return tok !== GTOK || !area.isConnected; };
    var hadList = !!area.querySelector('.vs-cat');
    if (!LAYOUTS[user] && !hadList) msg(area, '<div class="vs-msg">Loading...</div>');
    ensureLayout(user).then(function (L) {
      if (stale()) return;
      var need = items.filter(function (x) { return !L.items[lkey(x)] && !DETECTED[lkey(x)]; });
      var pre = need.length ? (function () {
        if (!hadList) msg(area, '<div class="vs-msg">Sorting titles into categories (0 of ' + need.length + ')...</div>');
        return detectMissing(need, function (d, t) { if (!hadList && !stale()) msg(area, '<div class="vs-msg">Sorting titles into categories (' + d + ' of ' + t + ')...</div>'); });
      })() : Promise.resolve();
      return pre.then(function () {
        if (stale()) return;
        if (need.length && isMe) {
          var ch = false;
          items.forEach(function (x) { var k = lkey(x); if (!L.items[k] && DETECTED[k]) { L.items[k] = { c: DETECTED[k].c, n: DETECTED[k].n }; ch = true; } });
          if (ch) saveLayout(L);
        }
        GCTX = { user: user, isMe: isMe, items: items };
        var G = buildCats(items, L);
        area.dataset.edit = isMe ? '1' : '0';
        paint(area, '<h3 class="vs-h">' + title + '<small>' + items.length + '</small></h3>' +
          (isMe ? '<div class="vs-hint">Drag a title to change its order, or drop it into another category. Use Sort by nation in each category to choose which nation to show. <span id="vs-stat"></span></div>' : '') +
          LCATS.map(function (lc) { return catBlock(lc[0], lc[1], G[lc[0]], isMe); }).join(''), true);
      });
    });
  }
  function saveLayout(L) {
    if (L._nosave) return;
    if (SAVING) { SAVE_AGAIN = true; return; }
    SAVING = true;
    var ok = true;
    function run() {
      SAVE_AGAIN = false;
      return api('/api/layout', { method: 'POST', body: { items: L.items, nations: L.nations } })
        .catch(function () { ok = false; })
        .then(function () { if (SAVE_AGAIN) return run(); });
    }
    run().then(function () {
      SAVING = false;
      var st = $('#vs-stat', page);
      if (st) st.textContent = ok ? '' : 'Could not save the arrangement. Check the connection and try again.';
    });
  }
  function applyDrop(d, t) {
    var ctx = GCTX; if (!ctx || !ctx.isMe) return;
    var L = LAYOUTS[ctx.user]; if (!L) return;
    var G = buildCats(ctx.items, L);
    var item = ctx.items.filter(function (x) { return lkey(x) === d.key; })[0]; if (!item) return;
    var cat = t.cat;
    var list = G[cat].all.filter(function (x) { return lkey(x) !== d.key; });
    var idx = list.length;
    if (t.type === 'card') {
      var ti = -1;
      list.forEach(function (x, i) { if (lkey(x) === t.key) ti = i; });
      if (ti >= 0) idx = ti + (t.after ? 1 : 0);
    }
    list.splice(idx, 0, item);
    list.forEach(function (x, i) {
      var k = lkey(x), m = L.items[k] || (L.items[k] = Object.assign({}, metaOf(L, x)));
      m.c = cat; m.p = i;
    });
    if (CATNAT[cat] && CATNAT[cat] !== metaOf(L, item).n) CATNAT[cat] = '';
    saveLayout(L);
    renderItems();
  }

  function markDone(key, btn) {
    var arr = DATA[ME.username] || [];
    var x = arr.filter(function (r) { return lkey(r) === key; })[0]; if (!x) return;
    var el = btn.closest('.vs-card'); if (el) el.classList.add('gone');
    api('/api/my/' + x.media_type + '/' + x.tmdb_id, { method: 'POST', body: { title: x.title, poster: x.poster, watched: 1, watchlist: 0 } })
      .then(function (r) { Object.assign(x, r); setTimeout(renderItems, 300); })
      .catch(function () { if (el) el.classList.remove('gone'); flash('Could not update. Try again.'); });
  }

  function renameList() {
    var head = $('.vs-lhead', page); if (!head || head.querySelector('form')) return;
    var cur = labelOf(VIEW);
    var btn = head.querySelector('[data-act="rename"]');
    var f = document.createElement('form');
    f.className = 'vs-rename';
    f.innerHTML = '<input class="vs-in" maxlength="60" aria-label="List name" value="' + esc(cur) + '"><button type="submit" class="vs-btn main sm">Save</button><button type="button" class="vs-btn sm" data-cancel>Cancel</button>';
    btn.replaceWith(f);
    var inp = f.querySelector('input'); inp.focus(); inp.select();
    f.querySelector('[data-cancel]').addEventListener('click', drawShell);
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') drawShell(); });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var next = inp.value.trim();
      if (!next || next === cur) { drawShell(); return; }
      api('/api/list-titles', { method: 'POST', body: { username: VIEW, title: next } })
        .then(function (r) { TITLES[VIEW] = r.title; drawShell(); }).catch(function (err) { flash(err.message); });
    });
  }

  page.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.classList || !e.target.classList.contains('vs-card')) return;
    var kk = (e.target.dataset.k || '').split('_'); if (kk[1]) play(kk[1], kk[0], ($('.vs-cn', e.target) || {}).textContent || '');
  });
  page.addEventListener('click', function (e) {
    var t = e.target;
    var a = t.closest('[data-act]');
    if (a) {
      var act = a.dataset.act;
      if (act === 'signin') { showModal('vs-account'); return; }
      if (act === 'rename') { renameList(); return; }
      if (act === 'done') { e.stopPropagation(); markDone(a.closest('.vs-card').dataset.k, a); return; }
    }
    var cd = t.closest('.vs-card.go');
    if (cd && cd.dataset.k) {
      var kk = cd.dataset.k.split('_'), nm = ($('.vs-cn', cd) || {}).textContent || '';
      if (a && a.dataset.act === 'more') { e.stopPropagation(); showModal('details', { id: Number(kk[1]), type: kk[0] === 'movie' ? 'movie' : 'show' }); return; }
      if (a && a.dataset.act === 'bm') { e.stopPropagation(); var it = (DATA[VIEW] || []).filter(function (z) { return lkey(z) === cd.dataset.k; })[0] || {}; a.classList.toggle('on', toggleBm(kk[1], kk[0], nm, it.year, it.poster)); return; }
      play(kk[1], kk[0], nm); return;
    }
    var u = t.closest('[data-user]');
    if (u) { VIEW = u.dataset.user; FILTER = 'all'; FRESH = true; CATNAT = { gl: '', bl: '', normal: '' }; loadData(VIEW).then(drawShell); return; }
    var f = t.closest('[data-f]');
    if (f) { FILTER = f.dataset.f; FRESH = true; page.querySelectorAll('[data-f]').forEach(function (b) { b.classList.toggle('on', b.dataset.f === FILTER); }); renderItems(); return; }
  });
  page.addEventListener('change', function (e) {
    var s = e.target.closest && e.target.closest('select[data-cat]');
    if (s) { CATNAT[s.dataset.cat] = s.value; renderItems(); }
  });

  var tEl = function (e) { return e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement); };
  var editArea = function (el) { var a = el && el.closest && el.closest('#vs-items'); return a && a.dataset.edit === '1' ? a : null; };
  function dropTarget(el, e) {
    var c = el.closest('[data-k]');
    if (c) {
      if (c.dataset.k === DRAG.key) return null;
      var r = c.getBoundingClientRect();
      return { type: 'card', el: c, cat: c.closest('.vs-cat').dataset.cat, key: c.dataset.k, after: e.clientX > r.left + r.width / 2 };
    }
    var cs = el.closest('.vs-cat');
    return cs ? { type: 'cat', el: cs, cat: cs.dataset.cat } : null;
  }
  function clearMarks() { page.querySelectorAll('.drop-before,.drop-after,.drop-on').forEach(function (x) { x.classList.remove('drop-before', 'drop-after', 'drop-on'); }); }
  function endDrag() { DRAG = null; page.querySelectorAll('.vs-card.dragging').forEach(function (x) { x.classList.remove('dragging'); }); }
  page.addEventListener('dragstart', function (e) {
    var el = tEl(e); if (!editArea(el)) return;
    var c = el.closest('[data-k]'); if (!c) return;
    DRAG = { key: c.dataset.k }; c.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', 'card'); } catch (x) { /* ignore */ }
  });
  page.addEventListener('dragover', function (e) {
    if (!DRAG) return;
    var el = tEl(e); if (!editArea(el)) return;
    clearMarks();
    var t = dropTarget(el, e); if (!t) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    if (t.type === 'card') t.el.classList.add(t.after ? 'drop-after' : 'drop-before'); else t.el.classList.add('drop-on');
  });
  page.addEventListener('drop', function (e) {
    if (!DRAG) return;
    var el = tEl(e); if (!editArea(el)) return;
    e.preventDefault();
    var t = dropTarget(el, e), d = DRAG;
    clearMarks(); endDrag();
    if (t) applyDrop(d, t);
  });
  page.addEventListener('dragend', function () { clearMarks(); endDrag(); });


  function sync() {
    if (!alive || !ME || DRAG || document.hidden) return;
    var v = VIEW;
    loadData(v).then(function () { if (alive && v === VIEW && !DRAG) renderItems(); }).catch(function () {});
  }
  var timer = setInterval(sync, 20000);
  window.addEventListener('focus', sync);

  function signedOut() {
    page.innerHTML = '<div class="vs-wrap enter-up"><h1 class="vs-title">My List</h1><div class="vs-empty-card"><p>Sign in to see and edit your lists.</p><button type="button" class="vs-btn main" data-act="signin">' + ICON.user + 'Sign in</button></div></div>';
  }
  function boot() {
    ME = getMe();
    if (!ME) { signedOut(); return; }
    if (!VIEW || (USERS.length && USERS.indexOf(VIEW) < 0)) VIEW = ME.username;
    renderPage();
  }
  var off = onMe(function () { if (alive) boot(); });
  loadMe().then(function () { if (alive) boot(); });
  return function () { alive = false; clearInterval(timer); window.removeEventListener('focus', sync); off(); };
}

export function component(anchor, props) {
  push(props, true);
  var root = tpl('<div class="vs-page"></div>')();
  append(anchor, root);
  var stop;
  effect(function () { stop = start(root); return function () { if (stop) stop(); }; });
  pop();
}
