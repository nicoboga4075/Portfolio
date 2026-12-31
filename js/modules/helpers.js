// What the other modules share: the data and texts of the page, its address, its sections and the scripts loaded on demand

/* What the build writes in the page as JSON: the metas of base.njk and the data attributes */

// The value of a JSON text the build writes (a meta, a data attribute), or the fallback when the text is missing or is not JSON
export function appParseJson(text, fallback) {
    // No text, or an empty one
    if (!text) {
        return fallback;
    }
    try {
        return JSON.parse(text);
    } catch {
        // A text that is not JSON
        return fallback;
    }
}

// The JSON of a meta that base.njk writes, or the fallback when the page lacks the meta, its content, or valid JSON
export function appMetaJson(name, fallback) {
    return appParseJson($(`meta[name="${name}"]`).attr('content'), fallback);
}

export const appArticles = appMetaJson('articles', []);

/* The texts shown by the scripts, in the language of the page */

// Visitor-facing strings needed at runtime (app.js only - standalone.js pages don't load i18next), authored once in _data/messages.json and embedded by base.njk into the <meta name="i18n-messages"> tag (same pattern as appArticles below). Page language is fixed server-side (separate _en/_fr builds), so init runs synchronously (initImmediate: false) and getMessage() can call t() right away without awaiting the init promise.
const appI18nMessages = appMetaJson('i18n-messages', {});

const appI18nResources = Object.keys(appI18nMessages).reduce((resources, key) => {
    Object.entries(appI18nMessages[key]).forEach(([lng, value]) => {
        resources[lng] ??= { translation: {} };
        resources[lng].translation[key] = value;
    });
    return resources;
}, {});

i18next.init({
    lng: getCurrentLanguage(),
    fallbackLng: false,
    initImmediate: false,
    resources: appI18nResources,
    // The variables of the messages are written {name}; their values stay as they are, since the messages go in the page as text, never as HTML
    interpolation: { prefix: '{', suffix: '}', escapeValue: false }
});

// {count, s} in a message: the s of the plural when the language asks for it at that count (from 2 in French, for all but 1 in English), so a message is written once for both forms
i18next.services.formatter.add('s', (count, language) => new Intl.PluralRules(language).select(count) === 'one' ? '' : 's');

// The message of a key in the language of the page, its {name} variables filled with the values given
export function getMessage(key, values) {
    return i18next.t(key, values);
}

/* The sections of the home page, in the order of the menu links */

export const appHomeSection = "home-section";
const appProjectSection = "projects-section";
export const appBlogSection = "blog-section";
const appContactSection = "contact-section";

const appMainSections = [
    "about-section",
    "resume-section",
    "services-section",
    appProjectSection,
    appBlogSection,
    appContactSection
];

export const appSubSections = new Set([
    "education",
    "experiences",
    "skills",
    "languages",
    "awards"
]);

const appSecondarySections = [
    "counter-section",
    "carousel-section"
];

export const appAllSections = [
    appHomeSection,
    ...appMainSections,
    ...appSubSections,
    ...appSecondarySections
];

export const appSkills = [
    "hard-skills",
    "soft-skills",
    "mad-skills"
];

/* The section or article the visitor is on: in the address and in the session */

// initTranslator() only bakes the language-switcher hrefs once, at page load (see its own comment in common.js) - without re-running it here, the switcher keeps pointing at whatever section was current at load time, however far the visitor scrolls afterward. Skip when the hash didn't actually change so scrolling within the same section doesn't re-run it every tick.
export function saveHashToSession(hash) {
    if (sessionStorage.getItem('currentHash') === hash) {
        return;
    }
    sessionStorage.setItem('currentHash', hash);
    initTranslator();
}

export function clearUrlPath() {
    history.replaceState(null, null, window.location.pathname);
}

export function getSlugFromUrl() {
    return window.location.hash.substring(1);
}

/* Small helpers of the page */

export function debounce(func, delay) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func(...args), delay);
    };
}

export function toggleVisibility(selector, visibleClass = 'd-flex') {
    const $element = $(selector);
    if ($element.is('[hidden]') || $element.hasClass('d-none')) {
        $element.prop('hidden', false).removeClass('d-none').addClass(visibleClass);
    } else {
        $element.prop('hidden', true).removeClass(visibleClass);
    }
}

export function cssVarToHex(name) {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.canvas.width = ctx.canvas.height = 1;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

/* Third-party and vendored scripts loaded on demand */

export function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            reject(new Error(`Failed to load ${src}`));
        };
        document.head.appendChild(script);
    });
}

const scriptPromises = new Map();

export function loadScriptOnce(src) {
    if (!scriptPromises.has(src)) {
        scriptPromises.set(src, loadScript(src).catch(error => {
            // Don't cache a failed load (offline, dropped connection while
            // the machine slept): drop the memoised promise so a later
            // trigger can retry from scratch.
            scriptPromises.delete(src);
            throw error;
        }));
    }
    return scriptPromises.get(src);
}
