const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { renderInclude } = require('./render');

const root = path.join(__dirname, '..', '..');
const nav = require(path.join(root, '_data', 'nav.json'));
const { cvLinks, locales } = require(path.join(root, 'package.json')).config;
const { cvLinksByLang, longDate } = require(path.join(root, '.eleventy'));
const languages = require(path.join(root, '_data', 'languages.json'));

// Renders the navbar include alone, its own includes read from _includes, the way Eleventy gives it its data
function render(fileSlug) {
    return renderInclude('nav.html', { page: { fileSlug, url: '/' }, nav, cvLinks, languages, version: '0.0.0', siteLanguages: { default: 'en', list: ['en', 'fr'] }, routes: {} });
}

test.describe('navbar CV button', () => {
    for (const lang of ['en', 'fr']) {
        test(`opens the ${lang} CV on CVDesignR`, () => {
            const html = render(`index_${lang}`);
            const hint = nav[lang].viewCv.replaceAll("'", '&#39;');
            expect(html).toContain(`<a id="nav-cv" class="btn btn-outline-primary" href="${cvLinks[lang].href}" target="_blank" rel="noopener"><span class="icon-external-link" aria-hidden="true"></span>${nav[lang].cv}<span class="sr-only"> ${hint}</span></a>`);
            expect(cvLinks[lang].href).toMatch(/^https:\/\/cvdesignr\.com\/p\/[0-9a-f]+$/);
        });
    }

    test('opens the CV of the default language in a language without a CV', () => {
        expect(cvLinksByLang({ en: 'https://cv.example/en', fr: 'https://cv.example/fr' }, ['en', 'fr', 'es'], 'en')).toEqual({ en: 'https://cv.example/en', fr: 'https://cv.example/fr', es: 'https://cv.example/en' });
    });

    test('writes the date of the CV in the language of the page', () => {
        expect(longDate('2026-12-11', 'en')).toBe('December 11, 2026');
        expect(longDate('2026-12-11', 'fr')).toBe('11 décembre 2026');
    });

    test('gives the date of the last change of every CV, not in the future', () => {
        for (const { updated } of Object.values(cvLinks)) {
            expect(updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(new Date(updated).getTime()).toBeLessThanOrEqual(Date.now());
        }
    });

    test('names only languages of the site in config.cvLinks', () => {
        for (const lang of Object.keys(cvLinks)) expect(Object.keys(locales)).toContain(lang);
    });
});
