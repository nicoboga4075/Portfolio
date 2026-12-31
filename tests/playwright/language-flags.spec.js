// The flags of the language switcher (localeFlag of .eleventy.js, _includes/language-switcher.html): one inline SVG per language of config.locales, decorative, before the code that stays as text.
const { test, expect } = require('@playwright/test');
const { localeFlag } = require('../../.eleventy');
const { renderInclude } = require('./render');
const { locales, defaultLang } = require('../../package.json').config;
const nav = require('../../_data/nav.json');

const env = { siteLanguages: { default: defaultLang, locales }, nav, page: { fileSlug: `index_${defaultLang}` } };

test.describe('language switcher flags', () => {
    const html = renderInclude('language-switcher.html', env);

    for (const [code, locale] of Object.entries(locales)) {
        test(`shows the flag of ${locale} before the text ${code.toUpperCase()}`, () => {
            const link = html.match(new RegExp(`<a class="lang-text" hreflang="${code}"[^>]*>(.*?)</a>`, 's'))[1];
            expect(link).toBe(`${localeFlag(locale)}${code.toUpperCase()}`);
            expect(link).toMatch(/^<svg [^>]*aria-hidden="true" focusable="false"/);
            expect(link).not.toContain('<img');
        });
    }

    test('gives the ids of a flag its own name, in the references too', () => {
        const flag = localeFlag('en_GB');
        expect(flag).toContain('id="flag-gb-a"');
        expect(flag).toContain('url(#flag-gb-a)');
    });

    test('stops on a locale without its flag file', () => {
        expect(() => localeFlag('xx_XX')).toThrow(/xx\.svg/);
    });
});
