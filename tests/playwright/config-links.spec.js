// The links the build reads from config of package.json (calendly, careerSlide, socials and the LinkedIn pages derived from them, analyticsId), checked in the preview build of every language.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const out = path.join(root, '.eleventy');
const { locales, calendly, careerSlide, socials, profile } = require(path.join(root, 'package.json')).config;
const projects = require(path.join(root, '_data', 'projects.json'));
const book = require(path.join(root, '_data', 'book.json'));
const { buildViewport } = require('../../.eleventy');

const read = file => fs.readFileSync(path.join(out, file), 'utf8');
const linkedin = socials.find(s => s.icon === 'linkedin').href;

test.describe('links read from config of package.json', () => {
    for (const lang of Object.keys(locales)) {
        test(`${lang}: the Calendly button opens the one address of config.calendly`, () => {
            // The Calendly button sits in the contact section, which a mobile build leaves out
            test.skip(buildViewport() !== 'desktop', 'The contact section is left out of a mobile build');
            const link = read(`index_${lang}.html`).match(/<a id="?calendly-cta"?[^>]*>/)[0];
            expect(link).toContain(`href="${calendly}"`);
            expect(link).toContain('target="_blank"');
            expect(link).toContain('rel="noopener"');
            expect(link).not.toContain('data-calendly-url');
        });

        test(`${lang}: the link under the book opens the slide of config.careerSlide in the language of the page`, () => {
            const link = read(`index_${lang}.html`).match(/<a class="book-slide"[^>]*>.*?<\/a>/);
            expect(link).not.toBeNull();
            expect(link[0]).toContain(`href="${careerSlide}/${lang}"`);
            expect(link[0]).toContain('target="_blank" rel="noopener"');
            expect(link[0]).toContain(book[lang].slide);
        });

        test(`${lang}: the Hire me button leads to the contact section of the page, not to LinkedIn`, () => {
            const html = read(`index_${lang}.html`);
            const start = html.indexOf('id="hireme-section"');
            // Once employed (openToWork at 0), the section is hidden, its button with it
            expect(start === -1).toBe(profile.openToWork === 0);
            const hireme = start === -1 ? '' : html.slice(start);
            const button = new RegExp(`<a href="/${lang}#contact-section" class="btn btn-primary`);
            // A mobile build leaves the contact section out, and the button with it: it never falls back on LinkedIn either way
            if (profile.openToWork && buildViewport() === 'desktop') {
                expect(hireme).toMatch(button);
            } else {
                expect(hireme).not.toMatch(button);
            }
            expect(html).not.toContain('/messaging/thread/new');
        });

        test(`${lang}: the See more projects button opens the projects page of the LinkedIn profile`, () => {
            const html = read(`index_${lang}.html`);
            const button = html.match(/<a id="more-projects"[^>]*>.*?<\/a>/);
            expect(button).not.toBeNull();
            expect(button[0]).toContain(`href="${linkedin}/details/projects"`);
            expect(button[0]).toContain('target="_blank" rel="noopener"');
            expect(button[0]).toContain(projects[lang].moreProjects);
        });

        test(`${lang}: every social link of config.socials is on the page`, () => {
            const html = read(`index_${lang}.html`);
            for (const s of socials) expect(html).toContain(`href="${s.href}"`);
        });
    }

    test('the preview build does not load Google Analytics', () => {
        expect(read('index_en.html')).not.toContain('js/analytics.js');
    });
});
