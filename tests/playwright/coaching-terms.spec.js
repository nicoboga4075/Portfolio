// The coaching terms of sale and the publisher details of the terms pages, in English and French: the details of config.publisher of package.json only show once filled in, the terms of sale and their links on the coaching pages, before the first price, only show once all of them are, and the privacy policy gives its legal bases, the portability right and the safeguard of each transfer.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const nunjucks = require('nunjucks');

const root = path.join(__dirname, '..', '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const { publisher } = require('../../package.json').config;

// The page rendered with the publisher details given, its front matter and the tags and includes of Eleventy taken out
const render = (lang, details, page = 'terms') => new nunjucks.Environment(null, { autoescape: true }).renderString(read(`${page}_${lang}.html`).replace(/^---[\s\S]*?---/, '').replaceAll('{% email %}', 'EMAIL').replace(/\{% include [^%]*%\}/g, ''), { publisher: details, azureUrl: 'https://azure.example', coachingTerms: details === filled, counter: { certifList: [] }, page: { fileSlug: `${page}_${lang}` }, linkedin: {} });

const filled = { address: '1 Test Street', phone: '+33 1 00 00 00 00', siren: '000 000 000', mediator: { name: 'Test Mediator', address: '2 Test Street', url: 'https://mediator.example' } };
const empty = { address: '', phone: '', siren: '', mediator: { name: '', address: '', url: '' } };

const labels = {
    en: { address: 'Address: ', phone: 'Phone: ', mediator: 'consumer mediator', withdrawal: 'Right of withdrawal', days: '14 days', basis: 'What is the legal basis of each use?', portability: '(portability)' },
    fr: { address: 'Adresse : ', phone: 'Téléphone : ', mediator: 'médiateur de la consommation', withdrawal: 'Droit de rétractation', days: '14 jours', basis: 'Sur quelle base légale ?', portability: '(portabilité)' }
};

test('config.publisher of package.json holds every detail the terms pages read', () => {
    expect(Object.keys(publisher).sort()).toEqual(Object.keys(filled).sort());
    expect(Object.keys(publisher.mediator).sort()).toEqual(Object.keys(filled.mediator).sort());
});

test('the Eleventy config shows the terms of sale only with every publisher detail', () => {
    expect(read('.eleventy.js')).toContain('eleventyConfig.addGlobalData("coachingTerms", [pkg.config.publisher, pkg.config.publisher.mediator].every(details => Object.values(details).every(Boolean)));');
});

for (const lang of ['en', 'fr']) {
    const label = labels[lang];

    test(`the ${lang} terms show the publisher details and the mediator once filled in`, () => {
        const html = render(lang, filled);
        expect(html).toContain(`<p>${label.address}1 Test Street.</p>`);
        expect(html).toContain(`<p>${label.phone}+33 1 00 00 00 00.</p>`);
        expect(html).toContain('SIREN 000 000 000.');
        expect(html).toContain('Test Mediator, 2 Test Street (<a href="https://mediator.example" target="_blank" rel="noopener">mediator.example</a>)');
    });

    test(`the ${lang} terms leave out the details still empty`, () => {
        const html = render(lang, empty);
        for (const text of [`<p>${label.address}`, `<p>${label.phone}`, 'SIREN', label.mediator, 'id="coaching-terms"']) expect(html, text).not.toContain(text);
    });

    test(`the ${lang} terms give the phone of both hosts and the right of withdrawal`, () => {
        const html = read(`terms_${lang}.html`);
        for (const text of ['+1 415 323 3482', '+353 1 706 3117', '<h2 id="coaching-terms">', `<h3>${label.withdrawal}</h3>`, label.days]) expect(html, text).toContain(text);
    });

    test(`the ${lang} coaching page links the terms of sale before its first price`, () => {
        const html = render(lang, filled, 'coaching');
        const link = html.indexOf(`href="/${lang}/terms#coaching-terms"`);
        expect(link).toBeGreaterThan(-1);
        expect(link).toBeLessThan(html.indexOf('class="coaching-price"'));
        // No link to a section the terms page leaves out
        expect(render(lang, empty, 'coaching')).not.toContain('#coaching-terms');
    });

    test(`the ${lang} policy gives the legal bases, the portability and the transfer safeguards`, () => {
        const html = read(`policy_${lang}.html`);
        expect(html).toContain(`<h2>${label.basis}</h2>`);
        expect(html).toContain(label.portability);
        expect(html).toContain('Data Privacy Framework');
        expect(html).toContain('Botpress, Inc.');
    });
}
