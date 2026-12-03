/* Wishlist state for the details modal. Shares the My List API with the My List page. */
import{yt as state,Z as get,_t as set}from"./BpaIgoJf.js";
import{c as showModal}from"./CNxN1_lr.js";
import{api,getMe,loadMe}from"./vsCore.js";

const W = state(0);
const WD = state(0);
const KEY = state('');
let suppress = false;

const typeOf = (d) => (d.type === 'movie' ? 'movie' : 'tv');
const keyOf = (d) => typeOf(d) + ':' + d.id;
function posterOf(d) {
	let u = String(d.posterUrl || '');
	try { u = decodeURIComponent(u); } catch (e) { /* keep raw */ }
	const m = /\/t\/p\/[^/]+(\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp))/i.exec(u) || /(\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp))(?:[?#].*)?$/i.exec(u);
	return m ? m[1] : '';
}

// Reactive: true when this title is on the signed-in user's wishlist.
export function wishOn(d) {
	return !!(d && d.id) && get(KEY) === keyOf(d) && get(W) === 1;
}

export function wishLoad(d) {
	if (!d || !d.id) return;
	const k = keyOf(d);
	set(KEY, k);
	set(W, 0);
	set(WD, 0);
	loadMe().then((me) => {
		if (!me) return;
		api('/api/my/' + typeOf(d) + '/' + d.id)
			.then((r) => { if (get(KEY) === k) { set(W, r && r.watchlist && !r.watched ? 1 : 0); set(WD, r && r.watched ? 1 : 0); } })
			.catch(() => {});
	});
}

// props: the details header props ({data, watched, onToggleWatched}).
export function wishClick(props) {
	const d = props.data;
	if (!d || !d.id) return;
	loadMe().then((me) => {
		if (!me) { showModal('vs-account'); return; }
		const on = wishOn(d);
		const body = { title: d.title || '', poster: posterOf(d) };
		if (on) {
			body.watchlist = 0;
		} else {
			body.watchlist = 1;
			body.watched = 0;
			set(WD, 0);
			// Wishlist and Watched are exclusive: unmark the app's own watched state first, without a second API write.
			if (props.watched && props.onToggleWatched) {
				suppress = true;
				try { props.onToggleWatched(); } finally { suppress = false; }
			}
		}
		set(W, on ? 0 : 1);
		api('/api/my/' + typeOf(d) + '/' + d.id, { method: 'POST', body }).catch(() => set(W, on ? 1 : 0));
	});
}

// Called when the app's own "Mark as watched" toggles. watched = new state.
export function watchedHook(d, watched) {
	if (suppress || !d || !d.id || !getMe()) return;
	const body = { title: d.title || '', poster: posterOf(d), watched: watched ? 1 : 0 };
	if (watched) {
		body.watchlist = 0;
		if (get(KEY) === keyOf(d)) set(W, 0);
	}
	api('/api/my/' + typeOf(d) + '/' + d.id, { method: 'POST', body }).catch(() => {});
}

// TV titles: the site has no Watched button for them, so the same slot works from the My List API alone.
export function tvWOn(d) {
	return !!(d && d.id) && get(KEY) === keyOf(d) && get(WD) === 1;
}
export function tvWClick(props) {
	const d = props.data;
	if (!d || !d.id) return;
	loadMe().then((me) => {
		if (!me) { showModal('vs-account'); return; }
		const on = tvWOn(d);
		const body = { title: d.title || '', poster: posterOf(d), watched: on ? 0 : 1 };
		if (!on) { body.watchlist = 0; set(W, 0); }
		set(WD, on ? 0 : 1);
		api('/api/my/' + typeOf(d) + '/' + d.id, { method: 'POST', body }).catch(() => set(WD, on ? 1 : 0));
	});
}

// Player finished a movie (crossed 90%): write Watched to My List. Shows are skipped: one episode is not the whole series.
export function playerWatched(meta) {
	if (!meta || meta.type !== 'movie' || !meta.tmdbId) return;
	const d = { id: meta.tmdbId, type: 'movie', title: meta.title, posterUrl: meta.poster };
	loadMe().then((me) => {
		if (!me) return;
		if (get(KEY) === keyOf(d)) { set(W, 0); set(WD, 1); }
		return api('/api/my/movie/' + meta.tmdbId, { method: 'POST', body: { title: meta.title || '', poster: posterOf(d), watched: 1, watchlist: 0 } });
	}).catch(() => {});
}
