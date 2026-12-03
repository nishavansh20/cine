/* Account / login modal (id "vs-account"). Same Modal component and open/close animation as the bell (notifications) modal. */
import{Dt as push,Et as pop,V as tpl,z as append,yt as state,Z as get,_t as set}from"./BpaIgoJf.js";
import{t as Modal}from"./Dn0C3_rf.js";
import{t as getModal}from"./CG7wrTIV.js";
import{n as ICON}from"./DboIgyKO.js";
import{api,esc,getMe,setMe,loadMe,SVG}from"./vsCore.js";

const ID = 'vs-account';

function mount(root, head) {
	let step = 0;
	const delay = () => 'style="--enter-delay: ' + (40 + 40 * step++) + 'ms"';
	const $ = (s) => root.querySelector(s);
	const say = (sel, ok, msg) => {
		const el = $(sel);
		if (el) el.innerHTML = '<p class="vs-note ' + (ok ? 'ok' : 'bad') + '">' + esc(msg) + '</p>';
	};
	const close = () => getModal(ID).hide();

	function loginView() {
		set(head, { t: 'Sign in', d: 'Use your host or user account' }, true);
		root.innerHTML =
			'<div class="vs-sec enter-up" ' + delay() + '>' +
			'<label class="vs-lab" for="vs-u">Username</label><input class="vs-in" id="vs-u" autocomplete="username" maxlength="64">' +
			'<label class="vs-lab" for="vs-p">Password</label><input class="vs-in" id="vs-p" type="password" autocomplete="current-password" maxlength="256">' +
			'<div id="vs-e"></div>' +
			'<button type="button" class="vs-btn main full" id="vs-go">Sign in</button></div>';
		const u = $('#vs-u'), p = $('#vs-p'), go = $('#vs-go');
		const submit = () => {
			$('#vs-e').innerHTML = '';
			go.disabled = true;
			api('/api/login', { method: 'POST', body: { username: u.value.trim(), password: p.value } })
				.then((me) => { setMe(me); accountView(); })
				.catch((err) => { say('#vs-e', false, err.message); go.disabled = false; });
		};
		go.addEventListener('click', submit);
		[u, p].forEach((i) => i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') submit(); }));
	}

	function accountView() {
		const me = getMe();
		if (!me) return loginView();
		const host = me.role === 'host';
		step = 0;
		set(head, { t: me.username, d: host ? 'Host account' : 'User account' }, true);
		root.innerHTML =
			'<div class="vs-sec enter-up vs-row" ' + delay() + '>' +
			'<a class="vs-btn main" href="/my-list" data-close>' + SVG.list + 'My List</a>' +
			'<button type="button" class="vs-btn" data-a="logout">' + SVG.logout + 'Sign out</button></div>' +
			'<div class="vs-sec enter-up" ' + delay() + '><h3 class="vs-h">Change password</h3><div class="vs-row">' +
			'<input class="vs-in" id="vs-np" type="password" placeholder="New password (10 to 128 characters)" autocomplete="new-password" maxlength="128">' +
			'<button type="button" class="vs-btn" data-a="pw">Save</button></div><div id="vs-pwm"></div></div>' +
			'<div class="vs-sec enter-up" ' + delay() + '><h3 class="vs-h">Change username</h3><div class="vs-row">' +
			'<input class="vs-in" id="vs-nu" placeholder="New username" maxlength="32">' +
			'<button type="button" class="vs-btn" data-a="nu">Save</button></div><div id="vs-num"></div></div>' +
			(host
				? '<div class="vs-sec enter-up" ' + delay() + '><h3 class="vs-h">Users</h3><div id="vs-users"><p class="vs-note">Loading...</p></div></div>' +
				  '<div class="vs-sec enter-up" ' + delay() + '><h3 class="vs-h">Create user</h3><div class="vs-row">' +
				  '<input class="vs-in" id="vs-cu" placeholder="Username" maxlength="32" autocomplete="off">' +
				  '<input class="vs-in" id="vs-cp" type="password" placeholder="Password (10 to 128 characters)" maxlength="128" autocomplete="new-password">' +
				  '<button type="button" class="vs-btn" data-a="create">' + SVG.plus + 'Create</button></div><div id="vs-cm"></div></div>'
				: '');
		if (host) users();
	}

	function users() {
		const me = getMe();
		api('/api/users')
			.then((list) => {
				$('#vs-users').innerHTML = list
					.map((x) => {
						const self = x.username === me.username;
						return '<div class="vs-user"><div class="vs-row sp"><span class="vs-uname">' + esc(x.username) +
							' <span class="vs-badge' + (x.role === 'host' ? ' host' : '') + '">' + esc(x.role) + '</span></span>' +
							(x.role === 'host' ? '' : '<button type="button" class="vs-btn sm bad" data-a="del" data-n="' + esc(x.username) + '">' + SVG.trash + 'Delete</button>') + '</div>' +
							'<div class="vs-row"><input class="vs-in" type="password" placeholder="New password for ' + (self ? 'yourself' : esc(x.username)) + '" autocomplete="new-password" maxlength="128" data-pw="' + esc(x.username) + '">' +
							'<button type="button" class="vs-btn sm" data-a="setpw" data-n="' + esc(x.username) + '">Set</button></div>' +
							'<div data-m="' + esc(x.username) + '"></div></div>';
					})
					.join('');
			})
			.catch((err) => { $('#vs-users').innerHTML = '<p class="vs-note bad">' + esc(err.message) + '</p>'; });
	}

	root.addEventListener('click', (ev) => {
		const link = ev.target.closest('[data-close]');
		if (link) { close(); return; }
		const b = ev.target.closest('[data-a]');
		if (!b) return;
		const a = b.dataset.a, n = b.dataset.n;
		const byName = (attr) => Array.from(root.querySelectorAll('[' + attr + ']')).find((el) => el.getAttribute(attr) === n);
		if (a === 'logout') {
			api('/api/logout', { method: 'POST' }).then(() => { setMe(null); location.assign('/'); });
		} else if (a === 'pw') {
			api('/api/change-password', { method: 'POST', body: { password: $('#vs-np').value } })
				.then(() => { $('#vs-np').value = ''; say('#vs-pwm', true, 'Password changed.'); })
				.catch((err) => say('#vs-pwm', false, err.message));
		} else if (a === 'nu') {
			api('/api/change-username', { method: 'POST', body: { username: $('#vs-nu').value.trim() } })
				.then((me) => { setMe(me); accountView(); say('#vs-num', true, 'Username changed.'); })
				.catch((err) => say('#vs-num', false, err.message));
		} else if (a === 'create') {
			api('/api/users', { method: 'POST', body: { username: $('#vs-cu').value.trim(), password: $('#vs-cp').value } })
				.then((r) => { $('#vs-cu').value = ''; $('#vs-cp').value = ''; say('#vs-cm', true, 'User ' + r.username + ' created.'); users(); })
				.catch((err) => say('#vs-cm', false, err.message));
		} else if (a === 'setpw') {
			const inp = byName('data-pw'), m = byName('data-m');
			api('/api/users/' + encodeURIComponent(n) + '/password', { method: 'POST', body: { password: inp.value } })
				.then(() => { inp.value = ''; m.innerHTML = '<p class="vs-note ok">Password updated.</p>'; })
				.catch((err) => { m.innerHTML = '<p class="vs-note bad">' + esc(err.message) + '</p>'; });
		} else if (a === 'del') {
			if (b.dataset.armed !== '1') {
				b.dataset.armed = '1';
				const label = b.innerHTML;
				b.textContent = 'Confirm delete';
				setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.innerHTML = label; } }, 4000);
				return;
			}
			api('/api/users/' + encodeURIComponent(n), { method: 'DELETE' })
				.then(() => users())
				.catch((err) => { const m = byName('data-m'); if (m) m.innerHTML = '<p class="vs-note bad">' + esc(err.message) + '</p>'; });
		}
	});

	root.innerHTML = '<p class="vs-note">Loading...</p>';
	loadMe(true).then((me) => (me ? accountView() : loginView()));
}

export default function Component(anchor, props) {
	push(props, true);
	const head = state({ t: 'Account', d: '' });
	Modal(anchor, {
		get id() { return props.id; },
		get title() { return get(head).t; },
		get description() { return get(head).d; },
		get icon() { return ICON.USER; },
		size: 'md',
		children: (a) => {
			const root = tpl('<div class="vs-body"></div>')();
			append(a, root);
			mount(root, head);
		},
		$$slots: { default: true }
	});
	pop();
}
