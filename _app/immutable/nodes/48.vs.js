/* Top 250 page. Port of the Vishv (vv-fixed) Top 250: server-side TMDB discover, ranked by rating, with
   Sort / Order / Genre / Original language / Country / Year from-to / Minimum votes, Title type (Movies, TV series, or both),
   Category (All / BL / GL) and "Romance genre only". Hand-written node module. */
import{Dt as push,Et as pop,V as tpl,z as append,st as effect}from"../chunks/BpaIgoJf.js";
import{c as showModal}from"../chunks/CNxN1_lr.js";
import{esc,tmdb,IMG,play,toggleBm,cardBtns}from"../chunks/vsCore.js";

var TYPES = [['movie', 'Movies'], ['tv', 'TV series']];
var LANGS = [['', 'Any'], ['en', 'English'], ['hi', 'Hindi'], ['ta', 'Tamil'], ['te', 'Telugu'], ['ml', 'Malayalam'], ['kn', 'Kannada'], ['bn', 'Bengali'], ['mr', 'Marathi'], ['pa', 'Punjabi'], ['ko', 'Korean'], ['ja', 'Japanese'], ['th', 'Thai'], ['zh', 'Chinese'], ['fr', 'French'], ['es', 'Spanish'], ['de', 'German'], ['it', 'Italian']];
var COUNTRIES = [['', 'Any'], ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['KR', 'South Korea'], ['JP', 'Japan'], ['TH', 'Thailand'], ['CN', 'China'], ['TW', 'Taiwan'], ['FR', 'France'], ['ES', 'Spain'], ['DE', 'Germany']];
var SORTS = [['rank', 'Ranking'], ['pop', 'Popularity'], ['title', 'Alphabetical'], ['rating', 'User rating'], ['votes', 'Number of votes'], ['date', 'Release date']];
var KEYF = {
	pop: function (x) { return x.popularity || 0; },
	title: function (x) { return (x.title || x.name || '').toLowerCase(); },
	rating: function (x) { return x.vote_average || 0; },
	votes: function (x) { return x.vote_count || 0; },
	date: function (x) { return x.release_date || x.first_air_date || ''; },
	rank: function (x) { return -(x._rank || 0); }
};
var TV_ALIAS = { 'Action': 'Action & Adventure', 'Adventure': 'Action & Adventure', 'Science Fiction': 'Sci-Fi & Fantasy', 'Fantasy': 'Sci-Fi & Fantasy', 'War': 'War & Politics' };
var CATS = {
	bl: { label: "BL (Boys' Love)", q: ['boys love', 'bl', 'yaoi', 'gay romance', 'gay relationship'], re: /boys'?\s?love|^bl$|yaoi|gay (romance|relationship)/i },
	gl: { label: "GL (Girls' Love)", q: ['girls love', 'yuri', 'lesbian romance', 'lesbian relationship'], re: /girls'?\s?love|yuri|lesbian (romance|relationship)/i }
};

function start(page) {
	var alive = true, GEN = null, KW = {};
	var TP = { types: ['movie'], cat: 'all', sort: 'rank', dir: 'desc', n: 0 };
	var F = { genre: '', lang: '', country: '', y1: '', y2: '', votes: '', rom: true };

	function loadGenres() {
		if (GEN) return Promise.resolve();
		return Promise.all([tmdb('/genre/movie/list', 'language=en-US'), tmdb('/genre/tv/list', 'language=en-US')]).then(function (r) {
			var hide = {}; Object.keys(TV_ALIAS).forEach(function (k) { hide[TV_ALIAS[k]] = 1; });
			var names = {};
			r[0].genres.concat(r[1].genres).forEach(function (g) { if (!hide[g.name]) names[g.name] = 1; });
			GEN = { movie: r[0].genres, tv: r[1].genres, names: Object.keys(names).sort() };
		});
	}
	function genreOf(type, n) {
		var want = type === 'tv' ? (TV_ALIAS[n] || n) : n;
		for (var i = 0; i < GEN[type].length; i++) if (GEN[type][i].name === want) return GEN[type][i];
		return null;
	}
	// Only genres that exist for every selected title type.
	function genresFor(types) { return GEN.names.filter(function (n) { return types.every(function (t) { return !!genreOf(t, n); }); }); }
	function kwIds(c) {
		if (KW[c]) return KW[c];
		var d = CATS[c];
		KW[c] = Promise.all(d.q.map(function (q) {
			return tmdb('/search/keyword', 'query=' + encodeURIComponent(q)).catch(function () { return { results: [] }; });
		})).then(function (res) {
			var ids = [];
			res.forEach(function (r) { (r.results || []).forEach(function (k) { if (d.re.test(k.name) && ids.indexOf(k.id) < 0) ids.push(k.id); }); });
			return ids;
		});
		return KW[c];
	}
	function buildParams(type, o) {
		var d = type === 'tv' ? 'first_air_date' : 'primary_release_date';
		var ids = [];
		if (o.genre) { var g = genreOf(type, o.genre); if (!g) return null; ids.push(g.id); }
		if (o.romance && type === 'movie') ids.push(10749);
		var p = 'language=en-US&include_adult=false';
		if (ids.length) p += '&with_genres=' + ids.join(',');
		if (o.d1) p += '&' + d + '.gte=' + o.d1;
		if (o.d2) p += '&' + d + '.lte=' + o.d2;
		if (o.v1) p += '&vote_count.gte=' + o.v1;
		if (o.lang) p += '&with_original_language=' + o.lang;
		if (o.country) p += '&with_origin_country=' + o.country;
		if (o.kw && o.kw.length) p += '&with_keywords=' + o.kw.join('|');
		if (o.kwExclude && o.kwExclude.length) p += '&without_keywords=' + o.kwExclude.join('|');
		return p;
	}
	function sortItems(a, key, dir) {
		var f = KEYF[key];
		return a.sort(function (x, y) { var A = f(x), B = f(y); return (A < B ? -1 : A > B ? 1 : 0) * (dir === 'asc' ? 1 : -1); });
	}
	// Best rated titles of every selected type, 13 pages each, merged.
	function fetchTop(types, o) {
		var err = null, jobs = [];
		types.forEach(function (t) {
			var p = buildParams(t, o); if (p === null) return;
			for (var i = 1; i <= 13; i++) {
				jobs.push(tmdb('/discover/' + t, p + '&sort_by=vote_average.desc&page=' + i).then(function (r) { return { t: t, r: r }; }, function (e) { err = err || e; return null; }));
			}
		});
		return Promise.all(jobs).then(function (res) {
			res = res.filter(Boolean);
			if (!res.length && err) throw err;
			var items = [];
			res.forEach(function (o2) { (o2.r.results || []).forEach(function (x) { x.media_type = o2.t; items.push(x); }); });
			return sortItems(items, 'rating', 'desc');
		});
	}

	function opts(list, cur) {
		return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
	}
	function chips(list, isOn, attr) {
		return list.map(function (c) { return '<button type="button" data-' + attr + '="' + esc(c[0]) + '" class="vs-tab' + (isOn(c[0]) ? ' on' : '') + '">' + esc(c[1]) + '</button>'; }).join('');
	}
	function fld(label, body) { return '<label class="vs-fld">' + label + body + '</label>'; }
	function genreOptions() {
		var avail = genresFor(TP.types);
		if (F.genre && avail.indexOf(F.genre) < 0) F.genre = ''; // genre no longer fits the chosen types
		return '<option value="">Any</option>' + avail.map(function (n) { return '<option' + (n === F.genre ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
	}
	function drawChips() {
		var t = page.querySelector('#tp-type'), c = page.querySelector('#tp-cat'), g = page.querySelector('#tp-g');
		if (t) t.innerHTML = chips(TYPES, function (k) { return TP.types.indexOf(k) >= 0; }, 't');
		if (c) c.innerHTML = chips([['all', 'All'], ['bl', CATS.bl.label], ['gl', CATS.gl.label]], function (k) { return TP.cat === k; }, 'c');
		if (g) g.innerHTML = genreOptions();
	}
	function shell() {
		page.innerHTML =
			'<div class="vs-wrap enter-up"><h1 class="vs-title">Top 250</h1>' +
			'<div class="vs-sect">Title type (pick one or both)</div><div class="vs-tabs" id="tp-type"></div>' +
			'<div class="vs-sect">Category</div><div class="vs-tabs" id="tp-cat"></div>' +
			'<div class="vs-filterbar">' +
			fld('Sort by', '<select class="vs-sel" data-k="sort">' + opts(SORTS, TP.sort) + '</select>') +
			fld('Order', '<select class="vs-sel" data-k="dir">' + opts([['desc', 'Descending'], ['asc', 'Ascending']], TP.dir) + '</select>') +
			fld('Genre', '<select class="vs-sel" id="tp-g" data-k="genre"></select>') +
			fld('Original language', '<select class="vs-sel" data-k="lang">' + opts(LANGS, F.lang) + '</select>') +
			fld('Country of origin', '<select class="vs-sel" data-k="country">' + opts(COUNTRIES, F.country) + '</select>') +
			fld('Year from', '<input class="vs-in" data-k="y1" type="number" placeholder="e.g. 2000" value="' + esc(F.y1) + '">') +
			fld('Year to', '<input class="vs-in" data-k="y2" type="number" placeholder="e.g. 2026" value="' + esc(F.y2) + '">') +
			fld('Minimum votes', '<input class="vs-in" data-k="votes" type="number" min="0" placeholder="auto" value="' + esc(F.votes) + '">') +
			'<button type="button" class="vs-btn sm" data-reset>Reset</button></div>' +
			'<label class="vs-chk"><input type="checkbox" data-k="rom"' + (F.rom ? ' checked' : '') + '> Romance genre only (applies to BL / GL movies)</label>' +
			'<div id="vs-top"></div></div>';
		drawChips();
	}
	function loadTop() {
		var box = page.querySelector('#vs-top'); if (!box) return;
		var tok = ++TP.n;
		box.innerHTML = '<div class="vs-msg">Loading...</div>';
		var o = { genre: F.genre, lang: F.lang, country: F.country, d1: F.y1 ? F.y1 + '-01-01' : '', d2: F.y2 ? F.y2 + '-12-31' : '', romance: F.rom && TP.cat !== 'all', kw: [] };
		var prep = Promise.resolve();
		if (TP.cat !== 'all') {
			var other = TP.cat === 'bl' ? 'gl' : 'bl';
			prep = Promise.all([kwIds(TP.cat), kwIds(other)]).then(function (r) { o.kw = r[0]; o.kwExclude = r[1]; });
		}
		prep.then(function () {
			if (TP.cat !== 'all' && !o.kw.length) { if (tok === TP.n && alive) box.innerHTML = '<div class="vs-empty">TMDB has no matching keyword tags for this category.</div>'; return; }
			o.v1 = F.votes || (TP.cat === 'all' ? '300' : '20');
			return fetchTop(TP.types, o).then(function (items) {
				if (tok !== TP.n || !alive) return;
				var top = items.slice(0, 250).map(function (x, i) { x._rank = i + 1; return x; });
				sortItems(top, TP.sort, TP.dir);
				box.innerHTML = top.length
					? '<div class="vs-hint">' + top.length + ' titles</div><div class="vs-grid static">' + top.map(function (x, i) { return card(x, i); }).join('') + '</div>'
					: '<div class="vs-empty">No titles found. Try both title types, or loosen the filters.</div>';
			});
		}).catch(function (err) { if (tok === TP.n && alive) box.innerHTML = '<div class="vs-msg">' + esc(err.message) + '</div>'; });
	}
	function card(x, i) {
		var t = x.title || x.name || '', y = String(x.release_date || x.first_air_date || '').slice(0, 4);
		return '<div class="vs-card go" tabindex="0" role="button" data-id="' + x.id + '" data-mt="' + esc(x.media_type) + '" style="--i:' + Math.min(i, 14) + '"><div class="vs-poster">' + cardBtns({ done: false, id: x.id }) + '<span class="vs-rank">' + x._rank + '</span><img loading="lazy" alt="" src="' + (x.poster_path ? IMG + esc(x.poster_path) : '') + '"></div><div class="vs-ct"><div class="vs-cn">' + esc(t) + '</div><small>' + esc(y) + '</small> <span class="vs-score">' + (x.vote_average ? x.vote_average.toFixed(1) : '') + '</span></div></div>';
	}
	function openCard(c) { if (c && c.dataset.id) showModal('details', { id: Number(c.dataset.id), type: c.dataset.mt === 'tv' ? 'show' : 'movie' }); }
	function playCard(c) { if (c && c.dataset.id) play(c.dataset.id, c.dataset.mt, (c.querySelector('.vs-cn') || {}).textContent || ''); }

	page.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('vs-card')) playCard(e.target); });
	page.addEventListener('click', function (e) {
		var cd = e.target.closest('.vs-card.go');
		if (cd) {
			var ab = e.target.closest('[data-act]'), act = ab && ab.dataset.act;
			if (act === 'more') { openCard(cd); return; }
			if (act === 'bm') { var im = cd.querySelector('img'), src = (im && im.getAttribute('src')) || ''; ab.classList.toggle('on', toggleBm(cd.dataset.id, cd.dataset.mt, (cd.querySelector('.vs-cn') || {}).textContent || '', '', src.indexOf(IMG) === 0 ? src.slice(IMG.length) : '')); return; }
			playCard(cd); return;
		}
		var t = e.target.closest('[data-t]');
		if (t) {
			var k = t.dataset.t;
			TP.types = TP.types.indexOf(k) >= 0 ? TP.types.filter(function (x) { return x !== k; }) : TP.types.concat(k);
			if (!TP.types.length) TP.types = [k]; // keep at least one type
			drawChips(); loadTop(); return;
		}
		var c = e.target.closest('[data-c]');
		if (c) { TP.cat = c.dataset.c; drawChips(); loadTop(); return; }
		if (e.target.closest('[data-reset]')) {
			TP = { types: TP.types, cat: TP.cat, sort: 'rank', dir: 'desc', n: TP.n };
			F = { genre: '', lang: '', country: '', y1: '', y2: '', votes: '', rom: true };
			shell(); loadTop();
		}
	});
	page.addEventListener('change', function (e) {
		var k = e.target.dataset && e.target.dataset.k; if (!k) return;
		if (k === 'sort' || k === 'dir') { TP[k] = e.target.value; loadTop(); return; }
		F[k] = k === 'rom' ? e.target.checked : e.target.value.trim();
		loadTop();
	});

	page.innerHTML = '<div class="vs-wrap enter-up"><h1 class="vs-title">Top 250</h1><div class="vs-msg">Loading...</div></div>';
	loadGenres().then(function () { if (alive) { shell(); loadTop(); } }).catch(function (err) {
		if (alive) page.innerHTML = '<div class="vs-wrap"><h1 class="vs-title">Top 250</h1><div class="vs-msg">' + esc(err.message) + '</div></div>';
	});
	return function () { alive = false; };
}

export function component(anchor, props) {
	push(props, true);
	var root = tpl('<div class="vs-page"></div>')();
	append(anchor, root);
	var stop;
	effect(function () { stop = start(root); return function () { if (stop) stop(); }; });
	pop();
}
