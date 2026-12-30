// Two images of a folder never share a name with another extension or another case (python.avif and python.png): one file is enough, else the name or the folder says what sets them apart. A language card shows the logo of its hard skill, images/skills/pictures/<key>.avif.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { renderInclude } = require('./render');
const { skillLogo } = require('../../.eleventy');

const root = path.join(__dirname, '..', '..');

test.describe('Names of the images', () => {
    test('are unique in their folder, whatever the extension and the case', () => {
        const files = fs.readdirSync(path.join(root, 'images'), { recursive: true, withFileTypes: true }).filter(entry => entry.isFile());
        const names = files.map(entry => path.join(entry.parentPath, path.parse(entry.name).name).toLowerCase());
        // The one pair kept on purpose: ESILV.avif (the tall logo of the education section) and esilv.webp (the square one of the coaching pages)
        const kept = path.join(root, 'images', 'schools', 'esilv').toLowerCase();
        expect(names.filter((name, index) => names.indexOf(name) !== index && name !== kept)).toEqual([]);
    });

    test('stay in images/: docs/public holds documents and videos only', () => {
        expect(fs.readdirSync(path.join(root, 'docs', 'public'), { recursive: true }).filter(file => /\.(png|jpe?g|webp|avif|svg|gif)$/i.test(file))).toEqual([]);
    });

    test('give each language card the logo of its skill', () => {
        const ids = [...renderInclude('languages.html').matchAll(/<a id="([^"]+)" class="blog-img main-language"/g)].map(match => match[1]);
        expect(ids).toEqual(['csharp', 'python', 'javascript']);
        for (const id of ids) expect(fs.existsSync(path.join(root, 'images', 'skills', 'pictures', `${id}.avif`)), id).toBe(true);
    });

    test('give each skill card its picture', () => {
        const { cards } = require('../../_data/skills.json');
        for (const { id } of cards) expect(fs.existsSync(path.join(root, 'images', 'skills', 'thumbnails', `${id}.avif`)), id).toBe(true);
    });

    test('give a skill its logo in its own format, AVIF, PNG or SVG', () => {
        expect(skillLogo('python')).toBe('images/skills/pictures/python.avif');
        expect(skillLogo('figma')).toBe('images/skills/pictures/figma.png');
        expect(skillLogo('netlify')).toBe('images/skills/pictures/netlify.svg');
        expect(skillLogo('no-such-skill')).toBe('images/skills/pictures/no-such-skill.png');
    });

    for (const lang of ['en', 'fr']) {
        test(`give each school of the ${lang} coaching page its logo`, () => {
            const schools = fs.readFileSync(path.join(root, `coaching_${lang}.html`), 'utf8').match(/<ul class="coaching-schools">.*?<\/ul>/s)[0];
            const logos = [...schools.matchAll(/src="([^"]+)"/g)].map(match => match[1]);
            expect(logos).toHaveLength(3);
            for (const logo of logos) expect(fs.existsSync(path.join(root, logo)), logo).toBe(true);
        });
    }
});
