// The FAB's position (bottom:24px;right:24px) is hardcoded in Botpress's own
// shadow-scoped stylesheet, not exposed as a CSS custom property, so
// page-level CSS can never reach it - the shadow root itself is open, so we
// inject our own override style directly into it instead, to move it away
// from our own #contact-icon button in the same corner, vertically centered
// on the navbar. Botpress rebuilds the shadow root's contents at least once
// after its own init settles, wiping out a one-shot injection, so a
// persistent observer keeps re-applying the override style whenever it goes
// missing. The navbar's own height shifts (.scrolled shrinks its padding),
// so the offset is recomputed - fixed pixels drift out of center between
// the two states - on every re-apply and on navbar resize.
// The same style also recolors the button (--primary) and its icon (--white) with
// the site's colors, which custom properties carry into the shadow root
// (page-level CSS can't reach it), and gives it the size and shadow of #contact-icon: a circle of --fab-size (css/common.css), which custom properties carry in too, without the second, bigger shadow Botpress adds on hover.
const BP_FAB_OVERRIDE_ID = 'bp-fab-position-override';
const BP_FAB_OVERRIDE_CSS = top => `.bpFabWrapper { bottom: auto !important; top: ${top}px !important; right: 20px !important; width: var(--fab-size) !important; height: var(--fab-size) !important; } .bpFabContainer { width: var(--fab-size) !important; height: var(--fab-size) !important; background-color: var(--primary) !important; box-shadow: 0 4px 6px var(--shadow-lg) !important; } .bpFabIcon { width: 100% !important; height: 100% !important; background-color: var(--white) !important; } .bpFab, .bpFab:hover { width: var(--fab-size) !important; height: var(--fab-size) !important; box-shadow: none !important; }`;

// Top offset that vertically centers a button of the given height on the navbar.
function navbarCenteredTop(height) {
	const navbar = document.getElementById('ftco-navbar');
	const navHeight = navbar ? navbar.getBoundingClientRect().height : 85;
	return Math.round((navHeight - height) / 2);
}

function watchBotpressFab(shadowRoot) {
	// The real bubble is in place, so the stand-in button goes.
	document.getElementById('bp-fab-stub')?.remove();
	function applyOverride() {
		const fab = shadowRoot.querySelector('.bpFabWrapper');
		// Until Botpress draws its bubble, the size it is about to get
		const fabHeight = fab ? fab.getBoundingClientRect().height : Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fab-size'));
		const top = navbarCenteredTop(fabHeight);
		const css = BP_FAB_OVERRIDE_CSS(top);
		const existing = shadowRoot.getElementById(BP_FAB_OVERRIDE_ID);
		// Writing textContent (even to the same value) is itself a childList
		// mutation the observer below is watching for - skipping no-op writes
		// keeps a stable navbar height from re-triggering itself forever.
		if (existing) {
			if (existing.textContent !== css) {
				existing.textContent = css;
			}
			return;
		}
		const style = document.createElement('style');
		style.id = BP_FAB_OVERRIDE_ID;
		style.textContent = css;
		shadowRoot.appendChild(style);
	}
	applyOverride();
	// subtree:false - only shadowRoot's own direct children (Botpress rebuilding
	// its top-level UI). subtree:true would also fire on every unrelated internal
	// mutation Botpress makes while running, each forcing a synchronous layout
	// via getBoundingClientRect above - enough volume to freeze the tab.
	new MutationObserver(applyOverride).observe(shadowRoot, { childList: true });
	const navbar = document.getElementById('ftco-navbar');
	if (navbar) {
		new ResizeObserver(applyOverride).observe(navbar);
	}
}

// Whether the chat started loading: not when the botpress meta lacks a script address
function loadBotpress() {
	// The script addresses of config.botpress in package.json, written into the botpress meta by base.njk
	const meta = document.querySelector('meta[name="botpress"]');
	// No botpress meta, or one without content: the chat cannot load
	if (!meta?.content) {
		console.warn('Botpress: no botpress meta on the page');
		return false;
	}
	let scripts = null;
	try {
		scripts = JSON.parse(meta.content);
	} catch {
		// A content that is not JSON: no script address, warned below
	}
	// No inject or bot script address: the chat cannot load
	if (!scripts?.inject?.src || !scripts.bot) {
		console.warn('Botpress: the botpress meta lacks the inject or bot script address');
		return false;
	}
	const injectScript = document.createElement('script');
	injectScript.src = scripts.inject.src;
	injectScript.integrity = scripts.inject.integrity;
	injectScript.crossOrigin = 'anonymous';
	injectScript.onload = function () {
		// Opens the chat the stand-in button was clicked for, once Botpress has mounted it.
		window.botpress.on('webchat:initialized', function () {
			// The welcome of common.chatWelcome in the language of the page, under the name of the bot as soon as the chat opens: it says the visitor talks to an AI before the first message (AI Act, article 50)
			window.botpress.config({ configuration: { botDescription: bpFabStub.dataset.welcome } });
			// The language of the page, which the instructions of the bot read as {{user.data.lang}} to greet and answer in it; the chat still opens if Botpress refuses it
			window.botpress.updateUser({ data: { lang: document.documentElement.lang } }).catch(error => console.warn('Botpress: the language of the page was not sent', error));
			window.botpress.open();
		});
		// Bot-specific config, regenerated by Botpress whenever the dashboard settings change - no SRI here since pinning a hash would break on their next update. Only appended once window.botpress.init exists, since two dynamically-inserted scripts execute in whichever order they finish downloading, not insertion order.
		const botScript = document.createElement('script');
		botScript.src = scripts.bot;
		document.head.appendChild(botScript);

		// #fab-root doesn't exist until the bot script's own async init
		// finishes, so watch for it instead of guessing a fixed delay.
		const fabRoot = document.getElementById('fab-root');
		if (fabRoot?.shadowRoot) {
			watchBotpressFab(fabRoot.shadowRoot);
			return;
		}
		const observer = new MutationObserver(function () {
			const root = document.getElementById('fab-root');
			if (root?.shadowRoot) {
				observer.disconnect();
				watchBotpressFab(root.shadowRoot);
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
	};
	document.head.appendChild(injectScript);
	return true;
}

// Botpress (~300 KB of React) only loads when the visitor clicks the stand-in bubble, with the third-party services allowed; base.njk renders it and app.css shows it from 1024px.
const bpFabStub = document.getElementById('bp-fab-stub');
if (bpFabStub) {
	const placeStub = function () {
		bpFabStub.style.top = `${navbarCenteredTop(bpFabStub.offsetHeight)}px`;
	};
	placeStub();
	const navbar = document.getElementById('ftco-navbar');
	if (navbar) {
		new ResizeObserver(placeStub).observe(navbar);
	}
	// Botpress is a third-party service of the consent banner (js/consent.js): without it allowed, the banner asks first, and the chat loads once it is; a refusal leaves the bubble to ask again
	bpFabStub.addEventListener('click', function onStubClick() {
		whenConsented('services', function () {
			bpFabStub.removeEventListener('click', onStubClick);
			// Busy only while the chat loads, not when it cannot
			if (loadBotpress()) {
				bpFabStub.setAttribute('aria-busy', 'true');
			}
		});
	});
}
