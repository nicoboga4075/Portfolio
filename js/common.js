// Shared helpers loaded before both standalone.js (light pages) and app.js (index/blog): the code that was identical (or trivially reconcilable) in both.

// The routes of package.json (config.appRoutes), written into the routes meta of every page by base.njk; light pages only ever match policy, terms, coaching and error404, and the "/{lng}" or "/{lng}/blog" patterns of index and blog cannot match their paths
function readRoutes() {
    const meta = document.querySelector('meta[name="routes"]');
    // No routes meta, or one without content: no route, so no page is matched and no redirect link is set
    if (!meta?.content) {
        return {};
    }
    try {
        return JSON.parse(meta.content);
    } catch {
        // A content that is not JSON: no route either
        return {};
    }
}

const appRoutes = readRoutes();

// The pages that restore the remembered #hash, whose own link resets it on click instead of being marked as the current page
const hashRoutes = new Set(['index', 'blog']);

// The languages the switcher offers (rendered by Eleventy from package.json config).
const appLanguages = new Set(
    Array.from(document.querySelectorAll('#language-switcher [hreflang]'), a => a.hreflang)
);

function getCurrentRoute() {
    const path = window.location.pathname;
    return Object.keys(appRoutes).find(key => {
        const pattern = `^${appRoutes[key].replace('{lng}', '[a-z]{2}')}/?$`;
        return new RegExp(pattern).test(path);
    }) || 'error404';
}

function getHashFromSession() {
    return sessionStorage.getItem('currentHash');
}

function getCurrentLanguage() {
    return document.documentElement.lang;
}

function capitalize(string, locale, allWords = true) {
    if (!allWords) {
        return string.charAt(0).toLocaleUpperCase(locale) + string.slice(1);
    }
    return string.split(' ').map(word => {
        if (word.length === 0) return word;
        const first = word[0].toLocaleUpperCase(locale);
        const remaining = word.slice(1).toLocaleLowerCase(locale);
        return first + remaining;
    }).join(' ');
}

// `date` is anything `new Date()` accepts, an ISO string ("2025-07-26", "2026-05-24T13:48:02Z") or a timestamp (Date.now()), now when omitted; `options` goes to toLocaleString, so for 2000-01-01 13:05:09 in en / fr dateStyle 'full' gives "Saturday, January 1, 2000" / "samedi 1 janvier 2000", 'long' "January 1, 2000" / "1 janvier 2000", 'medium' "Jan 1, 2000" / "1 janv. 2000", 'short' "1/1/00" / "01/01/2000", and timeStyle 'full' "1:05:09 PM <timezone name>" / "13:05:09 <nom du fuseau>", 'long' "1:05:09 PM UTC" / "13:05:09 UTC", 'medium' "1:05:09 PM" / "13:05:09", 'short' "1:05 PM" / "13:05"; combined, the date/time connector follows dateStyle: " at " / " à " for 'full' and 'long', ", " (en) / ", " or " " (fr) for 'medium' and 'short'.
function convertDate(date, lang, options, capitalized = true) {
    const text = new Date(date ?? Date.now()).toLocaleString(lang, options ?? { dateStyle: 'long' });
    return capitalized ? capitalize(text, lang) : text;
}

function getCurrentFullDate(lang, withTime = true) {
    return convertDate(Date.now(), lang, {
        dateStyle: 'short',
        ...(withTime && { timeStyle: 'medium' })
    }, false);
}

// Inverse of convertDate: `text` is a written date in `lang` (as convertDate writes it with dateStyle 'long'), optionally with a time, matched case-insensitively, so for 2000-01-01 13:05 "January 1, 2000" / "1 janvier 2000" gives "01/01/2000" and "January 1, 2000 at 1:05 PM" / "1 janvier 2000 à 13:05" gives "01/01/2000 13:05"; with `iso: true` "2000-01-01" / "2000-01-01T13:05"; the time is kept only if present, in 24h unless `hour12` is true (ignored when iso).
function parseDate(text, lang, iso = false, hour12 = false) {
    const months = Array.from({ length: 12 }, (_, i) =>
        new Date(2000, i, 15).toLocaleDateString(lang, { month: 'long' }).toLocaleLowerCase(lang)
    );
    const parts = text.toLocaleLowerCase(lang).replace(',', '').split(' ');
    const month = String(months.indexOf(parts.find(part => Number.isNaN(Number(part)))) + 1).padStart(2, '0');
    const day = parts.find(part => Number(part) <= 31).padStart(2, '0');
    const year = parts.find(part => Number(part) > 31);
    const date = iso ? `${year}-${month}-${day}` : `${day}/${month}/${year}`;

    const clock = parts.find(part => /^\d{1,2}:\d{2}/.test(part));
    if (!clock) {
        return date;
    }

    const meridiem = parts.find(part => part === 'am' || part === 'pm');
    if (hour12 && meridiem && !iso) {
        return `${date} ${clock} ${meridiem.toUpperCase()}`;
    }

    const [hour, minute, second] = clock.split(':');
    let hour24 = Number(hour);
    if (meridiem) {
        hour24 = hour24 % 12 + (meridiem === 'pm' ? 12 : 0);
    }
    const seconds = second ? `:${second}` : '';
    const time = `${String(hour24).padStart(2, '0')}:${minute}${seconds}`;
    return iso ? `${date}T${time}` : `${date} ${time}`;
}

// Same path, first segment swapped to langTarget. Keeps the remembered #hash.
function switchLanguage(url, langTarget) {
    try {
        const urlObj = new URL(url, window.location.origin);
        const pathParts = urlObj.pathname.split('/').filter(Boolean);
        if (pathParts.length > 0 && appLanguages.has(pathParts[0])) {
            pathParts[0] = langTarget;
            urlObj.pathname = `/${pathParts.join('/')}`;
            // initTranslator() runs (and bakes this href) before the page's own init saves the *current* hash to session - e.g. on the blog page, before initBlogPage() has saved the article slug - so the session value can still be stale (a leftover nav-link section hash); the hash already on `url` (read before clearUrlPath() strips it) is always the current page's real hash, so it wins.
            const urlHash = urlObj.hash ? urlObj.hash.slice(1) : '';
            const hash = urlHash || getHashFromSession();
            urlObj.hash = (hash && /^[\w-]+$/.test(hash)) ? `#${hash}` : '';
            return `${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
        }
        throw new Error("Language not recognized in URL");
    } catch (error) {
        console.error(error);
        return appRoutes.error404;
    }
}

// #language-switcher (language-switcher.html) lists every language, each already carrying a crawlable href to this page in that language: mark the current one and refresh every link's href (including the current one) with the remembered #hash.
function initTranslator() {
    const currentLang = getCurrentLanguage();
    document.querySelectorAll('#language-switcher [hreflang]').forEach(link => {
        const isCurrent = link.hreflang === currentLang;
        link.classList.toggle('on', isCurrent);
        if (isCurrent) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
        // Refresh the server-rendered href with the remembered #hash; keep it untouched if the URL can't be parsed (switchLanguage returns /404).
        const target = switchLanguage(window.location.href, link.hreflang);
        if (target !== appRoutes.error404) {
            link.href = target;
        }
    });
}

// The picture of each element, images/<folder>/<id>.<extension>: the src of an img, the background of any other element; a --<number> at the end of the id is left out (fft--1 and fft--2 both show images/icons/fft.svg: one picture shown twice, where each id must stay unique), so no picture file has two dashes in a row in its name (photo-2.png keeps its -2)
function loadImages(selector, folder, extension, one = false) {
    const imgs = document.querySelectorAll(`${selector}`);
    Array.from(imgs).some((el, index) => {
        const locationImg = `images/${folder}/${el.id.replace(/--\d+$/, '')}.${extension}`;
        if (el.tagName.toLowerCase() === 'img') {
            el.src = locationImg;
        } else {
            el.style.backgroundImage = `url(${locationImg})`;
        }
        // If first iteration, return true to stop further iteration
        return index === 0 && one;
    });
}

const darkSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');

// The #dark-icon button cycles through these; auto (nothing stored) follows the OS setting, mono is the light theme in greys (html.mono-mode of common.css). base.njk's inline script applies the same rule before first paint, and migrates the old 'darkMode' key to this one.
const themeChoices = ['auto', 'light', 'dark', 'mono'];

function getThemeChoice() {
    return localStorage.getItem('theme') ?? 'auto';
}

function isDarkModePreferred() {
    const choice = getThemeChoice();
    return choice === 'auto' ? darkSchemeQuery.matches : choice === 'dark';
}

// No argument: apply the choice (on page load, or when the OS setting changes); with an event (a click on the #dark-icon button, its listener at the end of this file): move to the next choice first, then apply. The icon, title and sr-only label show the choice, not the theme on screen, so auto keeps its own icon in both themes; fires `darkmodechange` so app.js can recolour the skills chart and the globe.
function toggleDarkMode(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
        const next = themeChoices[(themeChoices.indexOf(getThemeChoice()) + 1) % themeChoices.length];
        if (next === 'auto') {
            localStorage.removeItem('theme');
        } else {
            localStorage.setItem('theme', next);
        }
    }
    const choice = getThemeChoice();
    const isDark = isDarkModePreferred();
    document.documentElement.classList.toggle('dark-mode', isDark);
    document.documentElement.classList.toggle('mono-mode', choice === 'mono');
    // Browser chrome (Android address bar, Safari tab bar, PWA title bar) follows the page background; the meta itself is created by base.njk's inline script.
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
        themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--background-color').trim();
    }
    // Pages with the icon font (assets set in front matter) swap the icon-* class; others fall back to an emoji, same split as footer.html's icon-heart/icon-shield vs their emoji equivalents.
    const icon = document.getElementById('dark-icon');
    if (icon) {
        const suffix = choice.charAt(0).toUpperCase() + choice.slice(1);
        if (icon.dataset.iconMode === 'emoji') {
            // aria-hidden span, not the button's own textContent, so the accessible name keeps coming from the sr-only label, not the glyph.
            const span = icon.querySelector('span[aria-hidden]');
            span.textContent = span.dataset[`emoji${suffix}`];
        } else {
            icon.className = { auto: 'icon-adjust', light: 'icon-sun-o', dark: 'icon-moon-o', mono: 'icon-tint' }[choice];
        }
        const label = icon.dataset[`label${suffix}`];
        icon.querySelector('.sr-only').textContent = label;
        if ('originalTitle' in icon.dataset) {
            // Index/blog once app.js created the Bootstrap tooltip: its text lives in data-original-title, and an open one is edited in place since Bootstrap 4's show() on a shown tooltip stacks a second one.
            icon.dataset.originalTitle = label;
            const openTip = document.getElementById(icon.getAttribute('aria-describedby'));
            if (openTip) {
                openTip.querySelector('.tooltip-inner').textContent = label;
                icon.tooltip?.update();
            }
        } else if (icon.hasAttribute('title')) {
            // Index/blog on page load: this runs before app.js creates the Bootstrap tooltip, which then copies its text from this title.
            icon.title = label;
        }
        // Pages without Bootstrap have no title: standalone.css shows the .sr-only label updated above as the tooltip.
    }
    document.dispatchEvent(new CustomEvent('darkmodechange'));
}

function addRedirectById(elementId) {
    const el = document.getElementById(elementId);
    if (!el) {
        return;
    }
    const currentLang = getCurrentLanguage();
    const path = appRoutes[elementId];
    el.setAttribute('href', path ? path.replace('{lng}', currentLang) : `/${currentLang}`);
    // Self-links for policy/terms keep a real (crawlable) href but are marked current instead of getting the click handler below.
    if (!hashRoutes.has(elementId) && elementId === getCurrentRoute()) {
        el.setAttribute('aria-current', 'page');
        return;
    }
    el.addEventListener('click', function () {
        sessionStorage.clear(); // Reset hash for all other links
    });
}

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/service-worker.js', { scope: '/' })
            .catch(error => console.error(error));
    }
}

function hideLoader() {
    document.getElementById('ftco-loader')?.classList.remove('show');
}

// The e-mail of the author, written encoded by the build (emailCode of .eleventy.js: base64 of the reversed address) so that address harvesters reading the HTML don't find it
function decodeEmail(code) {
    return [...atob(code)].reverse().join('');
}

// Writes the address into each span of the {% email %} shortcode, in place of the hidden characters that keep its room
function revealEmails() {
    document.querySelectorAll('[data-email]').forEach(element => {
        element.textContent = decodeEmail(element.dataset.email);
    });
}

function setCopyrightYear() {
    const yearEl = document.getElementById('year');
    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }
}

// The scroll button of every page (base.njk): on the first screen it goes down to the bottom of the page (arrow down), past it it brings the page back to the top (arrow up), the first screen being 600px or half the scroll of a shorter page (policy, terms), whose bottom is then reached past it, its icon and its name (data-label-down, data-label-up) following; smoothly unless the visitor asks for less motion
function initBackToTop() {
    const button = document.getElementById('back-to-top');
    if (!button) {
        return;
    }
    const icon = button.querySelector('span');
    const isDown = () => window.scrollY < Math.min(600, (document.documentElement.scrollHeight - window.innerHeight) / 2);
    const update = () => {
        const down = isDown();
        icon.className = down ? 'icon-arrow-down' : 'icon-arrow-up';
        button.setAttribute('aria-label', down ? button.dataset.labelDown : button.dataset.labelUp);
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
    button.addEventListener('click', () => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: isDown() ? document.documentElement.scrollHeight : 0, behavior: reduce ? 'auto' : 'smooth' });
    });
}

// The skip link of every page (base.njk): moves the focus to the content (focusable through its tabindex="-1"), which scrolls to it, without following its #ftco-main, which the <base> of the page would resolve to another page
function initSkipLink() {
    const link = document.getElementById('skip-link');
    const main = document.getElementById('ftco-main');
    if (!link || !main) {
        return;
    }
    link.addEventListener('click', event => {
        event.preventDefault();
        main.focus();
    });
}

// The start-up functions a page can name in the data-init of its <body> (base.njk: initPage, of app.js or standalone.js, or initArticle on the articles and projects), called once the page has loaded, in place of an inline onload attribute, which a script-src without 'unsafe-inline' refuses
const pageInits = new Set(['initPage', 'initArticle']);

function runPageInit() {
    const name = document.body?.dataset.init;
    if (pageInits.has(name) && typeof window[name] === 'function') {
        window[name]();
    }
}

// Runs a function once the page has painted: at the next frame, the first one when a deferred script calls it, then out of it; at once in a background tab, which paints nothing
function afterPaint(callback) {
    if (document.hidden) {
        callback();
    } else {
        requestAnimationFrame(() => setTimeout(callback));
    }
}

// The stylesheets the first paint does without, their critical rules inlined in the page (data-href, written by inline-critical.mjs on the production build): asked for after it, so they never compete with what it needs; resolves once they have all loaded or failed
function loadDeferredStylesheets() {
    const links = [...document.querySelectorAll('link[data-href]')];
    return Promise.all(links.map(link => new Promise(resolve => {
        link.addEventListener('load', resolve);
        link.addEventListener('error', resolve);
        afterPaint(() => {
            link.href = link.dataset.href;
        });
    })));
}

// The word of the day (js/word-of-day.js) is only fetched in the Android app, where Capacitor hands its Local Notifications plugin to the page: a browser never loads it
function loadWordOfDay() {
    if (!window.Capacitor?.Plugins?.LocalNotifications) {
        return;
    }
    const script = document.createElement('script');
    script.src = 'js/word-of-day.js';
    document.head.appendChild(script);
}

// Run on every page as soon as this (deferred) script loads.
registerServiceWorker();
toggleDarkMode();
darkSchemeQuery.addEventListener('change', function () {
    if (getThemeChoice() === 'auto') {
        toggleDarkMode();
    }
});
hideLoader();
revealEmails();
setCopyrightYear();
initBackToTop();
initSkipLink();
loadWordOfDay();
Object.keys(appRoutes).forEach(addRedirectById);
const deferredStylesheets = loadDeferredStylesheets();
// The theme button (dark-mode.html), a listener rather than an inline onclick
document.getElementById('dark-icon')?.addEventListener('click', toggleDarkMode);
// The start-up functions measure the page: they wait for the stylesheets too, which may arrive after the load event
window.addEventListener('load', () => deferredStylesheets.then(runPageInit));
