// The terms pages credit the robot photo of the LLM card (Unsplash), the TEEXMA logo (Wikimedia Commons, CC BY-SA 4.0) and the Tux logo of Linux (Larry Ewing and The GIMP) of the skills, the Elasticsearch, PowerPoint, Excel and Word logos of the project cards, the Chess.com logo of the socials and the PostgreSQL logo of the project cards from Logo.dev, and the logos of the coaching page (Google Meet, Google Maps and Microsoft Teams from Wikimedia Commons, LinkedIn, the schools and the others from Logo.dev), in English and French, with safe external links.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');

test.describe('terms pages credits', () => {
    for (const lang of ['en', 'fr']) {
        test(`credits the TEEXMA logo on the ${lang} terms page`, () => {
            const html = fs.readFileSync(path.join(root, `terms_${lang}.html`), 'utf8');
            expect(html).toContain('TEEXMA');
            expect(html).toContain('Bassetti38');
            expect(html).toContain('https://commons.wikimedia.org/wiki/File:TEEXMA.png');
            expect(html).toContain('https://creativecommons.org/licenses/by-sa/4.0/');
            expect(html).toContain('Larry Ewing');
            expect(html).toContain('https://commons.wikimedia.org/wiki/File:Tux.svg');
            // The logos of the stack of the project cards, with their licence and their trademark owners
            expect(html).toContain('https://commons.wikimedia.org/wiki/File:Elasticsearch_logo.svg');
            expect(html).toContain('Apache 2.0');
            expect(html).toContain('Microsoft');
            // The logos fetched from Logo.dev, credited with a safe link to it
            expect(html).toContain(`<a href="https://logo.dev" target="_blank" rel="noopener">Logo.dev</a>`);
            expect(html).toContain('Chess.com');
            // The school logos of the coaching page, from Logo.dev too
            expect(html).toMatch(/Calendly, ESILV, EMLV, IIM, PostgreSQL, LinkedIn\) (?:come from|proviennent de)/);
            // The trademark owners, and no partnership implied
            expect(html).toMatch(/Google, (?:and showing them implies no partnership with these companies|et leur présence n'implique aucun partenariat avec ces sociétés)\./);
            // The logos of the coaching page from Wikimedia Commons
            for (const file of ['Google_Meet_icon_%282020%29.svg', 'Google_Maps_icon_%282020%29.svg', 'Microsoft_Office_Teams_%282025%E2%80%93present%29.svg']) expect(html).toContain(`https://commons.wikimedia.org/wiki/File:${file}`);
            // Wikimedia Commons named once, the file names of the links saying the rest
            expect(html.match(/Wikimedia Commons/g)).toHaveLength(1);
            const links = html.match(/<a href="https:\/\/(?:commons\.wikimedia\.org|creativecommons\.org)[^>]*>/g) || [];
            expect(links).toHaveLength(7);
            // PostgreSQL and LinkedIn come from Logo.dev, no longer from Wikimedia Commons
            expect(html).not.toMatch(/Postgresql_elephant|LinkedIn_icon/);
            for (const link of links) {
                expect(link).toContain('target="_blank"');
                expect(link).toContain('rel="noopener"');
            }
        });

        test(`credits the robot photo of the LLM card, from Unsplash, on the ${lang} terms page`, () => {
            const html = fs.readFileSync(path.join(root, `terms_${lang}.html`), 'utf8');
            const fr = lang === 'fr' ? 'fr/' : '';
            const license = lang === 'fr' ? 'https://unsplash.com/fr/licence' : 'https://unsplash.com/license';
            for (const href of [`https://unsplash.com/${fr}@coopery`, `https://unsplash.com/${fr}photos/-0xMiYQmk8g`, license]) {
                expect(html).toContain(`<a href="${href}" target="_blank" rel="noopener">`);
            }
            expect(html).toContain(`Mohamed Nohassi</a> ${lang === 'fr' ? 'sur' : 'on'} Unsplash`);
        });
    }

    test('ships the TEEXMA, Tux and LLM images the credits speak about', () => {
        expect(fs.existsSync(path.join(root, 'images', 'skills', 'pictures', 'teexma.png'))).toBe(true);
        expect(fs.existsSync(path.join(root, 'images', 'skills', 'pictures', 'linux.png'))).toBe(true);
        expect(fs.existsSync(path.join(root, 'images', 'skills', 'thumbnails', 'llm.avif'))).toBe(true);
        for (const logo of ['postgresql', 'elasticsearch', 'powerpoint', 'excel', 'word']) expect(fs.existsSync(path.join(root, 'images', 'skills', 'pictures', `${logo}.png`)), logo).toBe(true);
    });
});
