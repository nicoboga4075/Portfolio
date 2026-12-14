const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { longDate } = require('../../.eleventy');
const { renderInclude } = require('./render');

const root = path.join(__dirname, '..', '..');
const about = require(path.join(root, '_data', 'about.json'));
const { cvLinks } = require(path.join(root, 'package.json')).config;

// Renders the about include alone, the way Eleventy gives it its data
function render(lang) {
    return renderInclude('index-about.html', { page: { fileSlug: `index_${lang}` }, siteLanguages: { default: 'en' }, about, cvLinks, author: 'Author', profile: { age: 28, xp: 5 } });
}

test.describe('about section CV button', () => {
    for (const lang of ['en', 'fr']) {
        test(`opens the ${lang} CV on CVDesignR with the external link icon and the date of its last change`, () => {
            const html = render(lang).replaceAll(/>\s+</g, '><');
            expect(html).toContain(`<a target="_blank" rel="noopener" href="${cvLinks[lang].href}" id="cv-download" class="btn btn-outline-primary py-3 px-3"><span class="spinner"></span><span class="icon-external-link mr-2" aria-hidden="true"></span><span class="btn-label">${about[lang].viewCv}</span></a>`);
            expect(html).toContain(`<span id="last-update-date">${about[lang].cvUpdated} <time datetime="${cvLinks[lang].updated}">${longDate(cvLinks[lang].updated, lang)}</time></span>`);
        });
    }
});
