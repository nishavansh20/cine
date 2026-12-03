// Runtime endpoints for the Cinecat Workers (updated from catflix.mov), read by the app and fetch/XHR proxy.
window.__CONFIG__ = Object.assign(window.__CONFIG__ || {}, {
	PROXY_WORKER_DOMAIN: 'chandlerjaramillojxcs.workers.dev',
	WORKER_DOMAIN: 'a3cfaabfa-edge.workers.dev',
	VITE_ZCDN_URL: ['zcdn1', 'zcdn2', 'zcdn3'].map((n) => 'https://' + n + '.chandlerjaramillojxcs.workers.dev')[Math.floor(Math.random() * 3)],
	VITE_PROXY_URL: ['zstream-proxy1', 'zstream-proxy2', 'zstream-proxy3'].map((n) => 'https://' + n + '.chandlerjaramillojxcs.workers.dev')[Math.floor(Math.random() * 3)],
	TMDB_PROXY_URL: 'https://epfopf2vba.a3cfaabfa-edge.workers.dev',
	VITE_ELEVENLABS_URL: 'https://elevenlabs-proxy.a3cfaabfa-edge.workers.dev',
	VITE_ACR_API_URL: 'https://skip-intro.a3cfaabfa-edge.workers.dev',
	VITE_DISCOVER_API_URL: 'https://websearch.a3cfaabfa-edge.workers.dev',
	VITE_RELEASE_API_URL: 'https://zrelease.a3cfaabfa-edge.workers.dev',
	VITE_CHAPTERS_API_URL: 'https://zchapters.a3cfaabfa-edge.workers.dev',
	VITE_CHAPTERS_PIPELINE_URL: 'https://zchapters-pipeline.a3cfaabfa-edge.workers.dev',
	VITE_PARTY_API_URL: 'https://zparty.a3cfaabfa-edge.workers.dev',
	VITE_SOURCES_API_URL: "https://edge.catflix.mov",
	VITE_BACKEND_URL: "https://backend.catflix.mov",
	VITE_CAT_SKINS_URL: "",
	VITE_MUSIC_API_URL: 'https://zmusic.bluevelvet.space',
	VITE_TMDB_READ_API_KEY: 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJkODYzNGU3MGRkZjFjOTY2MDNiYzM5Y2UwZWYyNmYxYyIsIm5iZiI6MTc4OTY5NzE0OC44MTcsInN1YiI6IjZhYWM5YzdjMjM1YzM0MmI1ZTViY2YzNiIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.M7oNznrnbh_3fxb3EFlR9rWMmnhxaaIqrFOZOJfEiFo'
});

// ============================================================================
// Worker Origin Rewrite & Token Engine
// ============================================================================
(() => {
	if (window.__cinecatZcdnRewriteInstalled) return;
	window.__cinecatZcdnRewriteInstalled = true;

	const SERVICES = {
		zcdn: 'VITE_ZCDN_URL',
		'zstream-proxy': 'VITE_PROXY_URL',
		zmusic: 'VITE_MUSIC_API_URL',
		'skip-intro': 'VITE_ACR_API_URL',
		websearch: 'VITE_DISCOVER_API_URL',
		zrelease: 'VITE_RELEASE_API_URL',
		zchapters: 'VITE_CHAPTERS_API_URL',
		'zchapters-pipeline': 'VITE_CHAPTERS_PIPELINE_URL',
		zparty: 'VITE_PARTY_API_URL',
		'elevenlabs-proxy': 'VITE_ELEVENLABS_URL'
	};
	const RETIRED = /^([a-z0-9-]+)\.(?:bluevelvet\.space|funnylookingdoors\.online|spiderswithwebswithhallowness\.online|iamwatchingyou\.site|thepoliterefrigeratorsleepsnexttothedoor\.online|[a-z0-9-]+\.workers\.dev)$/i;
	const FALLBACK_ZCDN = 'https://zcdn1.chandlerjaramillojxcs.workers.dev';

	function redirect(rawUrl) {
		let url;
		try {
			url = new URL(rawUrl, location.href);
		} catch {
			return null;
		}
		/* proxy-account host swap */
		const pm = /^(zcdn[1-3]?|zstream-proxy[1-3]?|north)\.([a-z0-9-]+\.workers\.dev)$/i.exec(url.hostname);
		const pd = String(window.__CONFIG__?.PROXY_WORKER_DOMAIN || '').toLowerCase();
		if (pm && /^[a-z0-9.-]+$/.test(pd) && pm[2].toLowerCase() !== pd) {
			url.hostname = pm[1].toLowerCase() + '.' + pd;
			url.protocol = 'https:';
			return url.toString();
		}
		const custom = /^([a-z0-9-]+)\.spiderswithwebswithhallowness\.online$/i.exec(url.hostname);
		if (custom) {
			url.hostname = custom[1].toLowerCase() + '.a3cfaabfa-edge.workers.dev';
			url.protocol = 'https:';
			return url.toString();
		}
		const match = RETIRED.exec(url.hostname);
		const key = match && SERVICES[match[1].toLowerCase()];
		if (!key) return null;
		let target = window.__CONFIG__?.[key];
		if (!target && key === 'VITE_ZCDN_URL') target = FALLBACK_ZCDN;
		if (!target) return null;
		let configuredOrigin;
		try {
			configuredOrigin = new URL(target);
		} catch {
			return null;
		}
		if (configuredOrigin.host === url.host) return null;
		url.protocol = configuredOrigin.protocol;
		url.host = configuredOrigin.host;
		return url.toString();
	}

	const RB = new Map();
	try {
		for (const [k, v] of Object.entries(JSON.parse(sessionStorage.getItem('zcdn-rb') || '{}'))) RB.set(k, v);
	} catch {}
	const playToken = (u) => /\/play\/([^/]+)\//.exec(u.pathname)?.[1];
	function learn(text) {
		try {
			const d = JSON.parse(text);
			if (!d || !d.rb || !d.url) return;
			const token = playToken(new URL(d.url, location.href));
			if (!token) return;
			RB.set(token, d.rb);
			try {
				sessionStorage.setItem('zcdn-rb', JSON.stringify(Object.fromEntries([...RB].slice(-20))));
			} catch {}
		} catch {}
	}
	function withRb(raw) {
		try {
			const u = new URL(raw, location.href);
			const token = RB.size ? playToken(u) : undefined;
			const rb = token && RB.get(token);
			if (!rb || u.searchParams.has('_rb')) return raw;
			u.searchParams.set('_rb', rb);
			return u.toString();
		} catch {
			return raw;
		}
	}
	const isCdn = (raw) => {
		try {
			return new URL(raw, location.href).pathname === '/cdn';
		} catch {
			return false;
		}
	};

	const TMDB_HOST = /^(?:api\.themoviedb\.org|api\.tmdb\.org)$/i;
	let tmdbWorkerDownUntil = 0;
	function tmdbRestOf(raw) {
		try {
			const u = new URL(raw, location.href);
			if (!TMDB_HOST.test(u.hostname) || !u.pathname.startsWith('/3/')) return null;
			u.searchParams.delete('api_key');
			return u.pathname + u.search;
		} catch {
			return null;
		}
	}
	function tmdbBases() {
		const worker = window.__CONFIG__?.TMDB_PROXY_URL;
		const site = location.origin + '/m';
		return worker && Date.now() >= tmdbWorkerDownUntil ? [String(worker).replace(/\/+$/, ''), site] : [site];
	}
	function tmdbFetch(self, rest, input, init) {
		const headers = new Headers((init && init.headers) || (input instanceof Request ? input.headers : undefined));
		headers.delete('authorization');
		const signal = (init && init.signal) || (input instanceof Request ? input.signal : undefined);
		const bases = tmdbBases();
		const site = location.origin + '/m';
		const attempt = async (i) => {
			const base = bases[i];
			const last = i === bases.length - 1;
			const ctl = new AbortController();
			const timer = setTimeout(() => ctl.abort(), last ? 15000 : 4000);
			if (signal) signal.addEventListener('abort', () => ctl.abort(), { once: true });
			try {
				const res = await nativeFetch.call(self, base + rest, { method: 'GET', headers, credentials: 'omit', signal: ctl.signal });
				if (!last && (res.status >= 500 || res.status === 429 || res.status === 403)) throw new Error('gateway ' + res.status);
				return res;
			} catch (error) {
				if (signal && signal.aborted) throw error;
				if (!last) {
					if (base !== site) tmdbWorkerDownUntil = Date.now() + 120000;   // skip the Worker for two minutes, go straight to the site
					return attempt(i + 1);
				}
				throw error;
			} finally {
				clearTimeout(timer);
			}
		};
		return attempt(0);
	}
	function tmdbOpen(xhr, rest, extra) {
		xhr.__tmdb = true;
		const base = tmdbBases()[0];
		xhr.addEventListener('error', () => {
			if (base !== location.origin + '/m') tmdbWorkerDownUntil = Date.now() + 120000;
		});
		return nativeOpen.call(xhr, 'GET', base + rest, ...extra);
	}

	const nativeFetch = window.fetch;
	window.fetch = function (input, init) {
		const rawUrl = input instanceof Request ? input.url : input instanceof URL ? input.href : String(input);
		const tmdbRest = tmdbRestOf(rawUrl);
		if (tmdbRest) return tmdbFetch(this, tmdbRest, input, init);
		const final = withRb(redirect(rawUrl) || rawUrl);
		const result = final === rawUrl
			? nativeFetch.call(this, input, init)
			: nativeFetch.call(this, input instanceof Request ? new Request(final, input) : final, init);
		if (isCdn(final)) result.then((r) => r.clone().text().then(learn).catch(() => {}), () => {});
		return result;
	};

	const nativeOpen = XMLHttpRequest.prototype.open;
	XMLHttpRequest.prototype.open = function (method, url, ...rest) {
		const raw = url instanceof URL ? url.href : String(url);
		const tmdbRest = tmdbRestOf(raw);
		if (tmdbRest) return tmdbOpen(this, tmdbRest, rest);
		const final = withRb(redirect(raw) || raw);
		if (isCdn(final)) {
			this.addEventListener('load', () => {
				try {
					learn(typeof this.response === 'object' && this.response ? JSON.stringify(this.response) : this.responseText);
				} catch {}
			});
		}
		return nativeOpen.call(this, method, final === raw ? url : final, ...rest);
	};

	const nativeSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
	XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
		if (this.__tmdb && /^authorization$/i.test(name)) return;      // the baked-in read token must not be sent anywhere
		return nativeSetRequestHeader.call(this, name, value);
	};
})();

// ============================================================================
// Language Welcome Initializer (formerly language-welcome-v1.js)
// ============================================================================
(() => {
  const localeKey = "__MW::locale";
  const welcomeKey = "__MW::languageWelcome.v1";
  let saved = { state: { language: "en" }, version: 0 };
  try {
    const stored = JSON.parse(localStorage.getItem(localeKey) || "null");
    if (stored && typeof stored === "object") {
      saved = stored.state ? stored : { state: stored, version: 0 };
    }
    if (
      !saved.state ||
      typeof saved.state.language !== "string" ||
      !saved.state.language
    ) {
      saved = { ...saved, state: { ...saved.state, language: "en" } };
    }
    localStorage.setItem(localeKey, JSON.stringify(saved));
    if (localStorage.getItem(welcomeKey) === "done") return;
  } catch {
    // The dialog remains usable when storage is restricted; save reports errors.
  }

  function openWelcome() {
    const languages = [
      "en", "ar", "bg", "bn", "ca", "cs", "da", "de", "de-CH", "el", "es", "et", "fa", "fi", "fr", "gl", "gu", "he", "hi", "hu", "id", "is", "it", "ja", "km", "ko", "lv", "ne", "nl", "nv", "pa", "pl", "pt-BR", "pt-PT", "ro", "ru", "si", "sl", "sv", "ta", "th", "tok", "tr", "uk", "umb", "ur-PK", "vi", "zh", "zh-Hant"
    ];
    const dialog = document.createElement("dialog");
    dialog.id = "cinecat-language-welcome";
    dialog.setAttribute("aria-labelledby", "cinecat-language-title");
    dialog.setAttribute("aria-describedby", "cinecat-language-description");
    const style = document.createElement("style");
    style.textContent = `
      #cinecat-language-welcome { box-sizing:border-box; position:fixed; inset:0; width:min(420px,calc(100vw - 32px)); max-height:calc(100dvh - 32px); margin:auto; padding:28px; border:1px solid rgb(255 255 255 / .1); border-radius:28px; background:rgb(13 13 13 / .96); color:#fff; box-shadow:0 24px 60px -20px rgb(0 0 0 / .8); font:16px/1.5 Lato,system-ui,sans-serif; text-align:left; animation:cinecat-lang-in 260ms cubic-bezier(.16,1,.3,1); }
      #cinecat-language-welcome::backdrop { background:rgb(0 0 0 / .6); backdrop-filter:blur(12px); animation:cinecat-lang-fade 200ms ease-out; }
      #cinecat-language-welcome * { box-sizing:border-box; }
      #cinecat-language-welcome h2 { font-size:26px; line-height:1.15; font-weight:700; margin:0 0 8px; letter-spacing:-.02em; color:#fff; }
      #cinecat-language-welcome p { margin:0 0 22px; color:rgb(255 255 255 / .6); font-size:14px; line-height:1.5; }
      #cinecat-language-welcome label { display:block; font-size:13px; font-weight:600; margin:0 0 8px 4px; color:rgb(255 255 255 / .75); }
      #cinecat-language-welcome input[type=search] { appearance:none; -webkit-appearance:none; width:100%; height:48px; padding:0 18px 0 46px; font:500 15px/1 Lato,system-ui,sans-serif; color:#fff; background:rgb(255 255 255 / .06) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23ffffff99' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='m20 20-3.5-3.5'/%3E%3C/svg%3E") no-repeat left 16px center / 18px; border:1px solid rgb(255 255 255 / .12); border-radius:999px; color-scheme:dark; transition:background-color 200ms,border-color 200ms; }
      #cinecat-language-welcome input[type=search]::placeholder { color:rgb(255 255 255 / .45); }
      #cinecat-language-welcome input[type=search]::-webkit-search-cancel-button { display:none; }
      #cinecat-language-welcome input[type=search]:hover, #cinecat-language-welcome input[type=search]:focus { background-color:rgb(255 255 255 / .1); border-color:rgb(255 255 255 / .22); outline:none; }
      #cinecat-language-welcome ul { list-style:none; margin:10px 0 0; padding:6px; height:216px; overflow-y:auto; scrollbar-width:none; border:1px solid rgb(255 255 255 / .08); border-radius:20px; background:rgb(255 255 255 / .03); }
      #cinecat-language-welcome ul::-webkit-scrollbar { display:none; }
      #cinecat-language-welcome li { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:40px; padding:0 14px; border-radius:14px; font-size:14px; font-weight:500; color:rgb(255 255 255 / .7); cursor:pointer; transition:background-color 150ms,color 150ms; }
      #cinecat-language-welcome li small { display:inline; margin:0; color:rgb(255 255 255 / .4); font-size:12px; }
      #cinecat-language-welcome li:hover, #cinecat-language-welcome li.active { background:rgb(255 255 255 / .08); color:#fff; }
      #cinecat-language-welcome li[aria-selected=true] { background:rgb(255 255 255 / .14); color:#fff; }
      #cinecat-language-welcome li.empty { cursor:default; color:rgb(255 255 255 / .45); justify-content:center; }
      #cinecat-language-welcome li.empty:hover { background:none; }
      #cinecat-language-welcome button { display:block; width:100%; height:48px; margin-top:20px; padding:0 18px; border:0; border-radius:999px; background:#fff; color:#000; font:700 15px/1 Lato,system-ui,sans-serif; cursor:pointer; transition:background-color 200ms,scale 120ms; }
      #cinecat-language-welcome button:hover { background:#e5e7eb; }
      #cinecat-language-welcome button:active { scale:.97; }
      #cinecat-language-welcome :focus-visible { outline:2px solid rgb(255 255 255 / .85); outline-offset:3px; }
      #cinecat-language-welcome small { display:block; margin-top:14px; color:rgb(255 255 255 / .45); font-size:12px; text-align:center; }
      #cinecat-language-welcome [role=alert] { margin:12px 0 0; color:#fca5a5; font-size:13px; }
      @keyframes cinecat-lang-in { from { opacity:0; transform:translateY(10px) scale(.96); } }
      @keyframes cinecat-lang-fade { from { opacity:0; } }
      @media (prefers-reduced-motion:reduce) { #cinecat-language-welcome, #cinecat-language-welcome::backdrop { animation:none; } }
    `;
    dialog.innerHTML = `<form><h2 id="cinecat-language-title">Make yourself at home.</h2><p id="cinecat-language-description">Choose the language for Cinecat and movie and show titles. English is our default.</p><label for="cinecat-language-search">Your language</label><input id="cinecat-language-search" type="search" placeholder="Search your language" autocomplete="off" spellcheck="false" autofocus><ul id="cinecat-language-list" role="listbox" aria-label="Languages"></ul><button type="submit">Continue to Cinecat</button><small>You can change this anytime in Settings.</small><p role="alert" hidden></p></form>`;
    const search = dialog.querySelector("input");
    const list = dialog.querySelector("ul");
    const current = saved.state.language;
    if (!languages.includes(current)) languages.push(current);
    const english = (() => {
      try {
        return new Intl.DisplayNames(["en"], { type: "language" });
      } catch {
        return null;
      }
    })();
    const entries = languages.map((code) => {
      let name = code;
      try {
        name =
          new Intl.DisplayNames([code], { type: "language" }).of(code) || code;
      } catch {
        /* Keep the code for custom locales. */
      }
      let label = "";
      try {
        label = (english && english.of(code)) || "";
      } catch {
        /* No English name for this code. */
      }
      if (code === "en") name = "English";
      return { code, name, label: label && label !== name ? label : "" };
    });
    const select = { value: current };
    let visible = [];
    let active = -1;
    const fold = (text) =>
      text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    function render() {
      const query = fold(search.value.trim());
      visible = entries.filter(
        (e) =>
          !query ||
          fold(e.name).includes(query) ||
          fold(e.label).includes(query) ||
          e.code.toLowerCase().includes(query),
      );
      list.textContent = "";
      if (!visible.length) {
        const none = document.createElement("li");
        none.className = "empty";
        none.textContent = "No language found";
        list.appendChild(none);
        active = -1;
        return;
      }
      if (active >= visible.length || active < 0) {
        const at = visible.findIndex((e) => e.code === select.value);
        active = query ? 0 : at;
      }
      visible.forEach((e, i) => {
        const li = document.createElement("li");
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(e.code === select.value));
        if (i === active) li.className = "active";
        li.append(e.name);
        if (e.label) {
          const hint = document.createElement("small");
          hint.textContent = e.label;
          li.append(hint);
        }
        li.addEventListener("click", () => {
          select.value = e.code;
          render();
        });
        list.appendChild(li);
      });
    }
    function move(step) {
      if (!visible.length) return;
      active = (active + step + visible.length) % visible.length;
      render();
      list.children[active]?.scrollIntoView({ block: "nearest" });
    }
    search.addEventListener("input", () => {
      active = -1;
      render();
    });
    search.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        move(-1);
      } else if (event.key === "Enter" && search.value.trim() && visible[active]) {
        event.preventDefault();
        select.value = visible[active].code;
        search.value = "";
        render();
      }
    });
    render();
    setTimeout(() => list.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "center" }), 0);
    dialog.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        const latest =
          JSON.parse(localStorage.getItem(localeKey) || "null") || saved;
        const envelope = latest.state ? latest : { state: latest, version: 0 };
        localStorage.setItem(
          localeKey,
          JSON.stringify({
            ...envelope,
            state: { ...envelope.state, language: select.value },
          }),
        );
        localStorage.setItem(welcomeKey, "done");
        location.reload();
      } catch {
        const error = dialog.querySelector("[role=alert]");
        error.textContent =
          "Your browser could not save this choice. Allow site storage, or press Escape and choose a language in Settings.";
        error.hidden = false;
      }
    });
    dialog.addEventListener("cancel", () => {
      try {
        localStorage.setItem(welcomeKey, "done");
      } catch {
        /* Storage may be unavailable. */
      }
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      style.remove();
    });
    document.head.appendChild(style);
    document.body.appendChild(dialog);
    dialog.showModal();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", openWelcome, { once: true });
  else openWelcome();
})();
