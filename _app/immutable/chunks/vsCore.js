/* Shared client for the login / My List / Top 250 features. Plain ES module, no dependencies. */
import { n as goto, u as resolve } from './COJbqrgx.js';
import { r as BM, s as bmRemove, t as bmAdd } from './byMtKTX2.js';

export const esc = (s) =>
	String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function api(path, opts) {
	opts = opts || {};
	const init = { method: opts.method || 'GET', credentials: 'same-origin', headers: {} };
	if (opts.body !== undefined) {
		init.headers['Content-Type'] = 'application/json';
		init.body = JSON.stringify(opts.body);
	}
	return fetch(path, init).then((r) =>
		r
			.json()
			.catch(() => ({}))
			.then((j) => {
				if (r.status === 401 && path !== '/api/login') { location.reload(); }
				if (!r.ok) {
					const e = new Error(j.error || 'Request failed');
					e.status = r.status;
					throw e;
				}
				return j;
			})
	);
}

// Signed-in user: undefined = not loaded yet, null = signed out, {username, role} = signed in.
let ME;
const subs = new Set();
export const getMe = () => ME;
export function setMe(m) {
	ME = m;
	subs.forEach((f) => {
		try {
			f(ME);
		} catch (e) {
			console.error(e);
		}
	});
}
export function onMe(f) {
	subs.add(f);
	return () => subs.delete(f);
}
export function loadMe(force) {
	if (ME !== undefined && !force) return Promise.resolve(ME);
	return api('/api/me').then(
		(m) => {
			setMe(m);
			return m;
		},
		() => {
			setMe(null);
			return null;
		}
	);
}

export const tmdbToken = () => (window.__CONFIG__ || {}).VITE_TMDB_READ_API_KEY || '';
export function tmdb(path, qs) {
	return fetch('https://api.themoviedb.org/3' + path + '?' + (qs || ''), {
		headers: { Authorization: 'Bearer ' + tmdbToken(), Accept: 'application/json' }
	}).then((r) => {
		if (!r.ok) throw new Error('TMDB ' + r.status);
		return r.json();
	});
}
export const IMG = 'https://image.tmdb.org/t/p/w342';

// Site feather icons (same paths as the icon set in tzsnx6xi.js) for markup we build by hand.
const S = (inner) =>
	'<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
	inner +
	'</svg>';
export const SVG = {
	user: S('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>'),
	check: S('<polyline points="20 6 9 17 4 12"></polyline>'),
	checkCircle: S('<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>'),
	trash: S('<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>'),
	edit: S('<path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>'),
	logout: S('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line>'),
	list: S('<line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>'),
	award: S('<circle cx="12" cy="8" r="7"></circle><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline>'),
	star: S('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>'),
	plus: S('<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>'),
	bookmark: S('<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>'),
	dots: S('<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"></circle><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"></circle><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"></circle>')
};

// Card helpers shared by My List and Top 250: card click plays the title, 3 dots opens the details modal,
// the left circle is the site bookmark (or, on a wishlist card, the check circle that marks it watched).
const slug = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'watch';
export function play(id, type, title) {
	const mt = type === 'movie' ? 'movie' : 'tv';
	goto(resolve('/media/[media]', { media: 'tmdb-' + mt + '-' + id + '-' + slug(title) }));
}
export const isBm = (id) => { try { return !!BM.bookmarks[String(id)]; } catch (e) { return false; } };
export function toggleBm(id, type, title, year, posterPath) {
	const k = String(id);
	if (isBm(k)) bmRemove(k);
	else bmAdd({ tmdbId: k, type: type === 'movie' ? 'movie' : 'show', title: title || '', releaseYear: Number(year) || 0, poster: posterPath ? IMG + posterPath : undefined });
	return isBm(k);
}
export function cardBtns(o) {
	const left = o.done
		? '<button type="button" class="vs-cb vs-done" data-act="done" title="Mark as watched" aria-label="Mark as watched">' + SVG.check + '</button>'
		: '<button type="button" class="vs-cb vs-bm' + (isBm(o.id) ? ' on' : '') + '" data-act="bm" title="Bookmark" aria-label="Bookmark">' + SVG.bookmark + '</button>';
	return left + '<button type="button" class="vs-cb vs-more" data-act="more" title="More info" aria-label="More info">' + SVG.dots + '</button>';
}
