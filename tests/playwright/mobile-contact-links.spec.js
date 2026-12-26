// A mobile build (viewport of .eleventy.js, no preset in the Lighthouse plugin of netlify.toml) leaves the contact section out, so the hero and hire me leave out their contact button too, and a desktop build keeps both; the Contact menu, whose section is missing, is hidden by app.js (tested in js/app.test.js).
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { renderInclude } = require('./render');

const root = path.join(__dirname, '..', '..');
const hero = require(path.join(root, '_data', 'hero.json'));
const hireme = require(path.join(root, '_data', 'hireme.json'));

const page = { fileSlug: 'index_en' };
const siteLanguages = { default: 'en' };
const renderHero = viewport => renderInclude('index-home.html', { page, siteLanguages, author: 'Nicolas BOGALHEIRO', hero, hireme, linkedin: { url: 'https://example.com/profile' }, profile: { openToWork: 2 }, viewport });
const renderHireme = viewport => renderInclude('index-hireme.html', { page, siteLanguages, hireme, profile: { openToWork: 2 }, viewport });

test('a desktop build keeps the contact buttons of the hero and of hire me', () => {
    expect(renderHero('desktop')).toContain('href="/en#contact-section"');
    expect(renderHireme('desktop')).toContain('href="/en#contact-section"');
});

test('a mobile build leaves the contact buttons of the hero and of hire me out, and the rest of both sections in', () => {
    const heroHtml = renderHero('mobile');
    const hiremeHtml = renderHireme('mobile');
    expect(heroHtml).toContain('id="home-section"');
    expect(heroHtml).not.toContain('#contact-section');
    expect(hiremeHtml).toContain('id="hireme-section"');
    expect(hiremeHtml).not.toContain('#contact-section');
});
