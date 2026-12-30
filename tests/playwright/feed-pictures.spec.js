// The pictures of the Atom feeds: the build writes each article card (images/blog/thumbnails/<id>.avif) as a JPEG in feed/, the format every feed reader shows, so the repository keeps one file per picture.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.join(__dirname, '..', '..');
const { entries } = require(path.join(root, '_data', 'blog.json'));

for (const lang of ['en', 'fr']) {
    test(`the ${lang} feed gives each article its card picture as a JPEG of 1200 px at most, with its real size`, async () => {
        const feed = fs.readFileSync(path.join(root, '.eleventy', `feed_${lang}.xml`), 'utf8');
        const pictures = [...feed.matchAll(/<link rel="enclosure" type="image\/jpeg" href="https:\/\/[^/]+\/([^"]+)" length="(\d+)"\/>/g)].map(match => ({ file: match[1], length: Number(match[2]) }));
        expect(pictures.map(picture => picture.file)).toEqual(entries.map(entry => `feed/${entry.id}.jpg`));
        for (const { file, length } of pictures) {
            const built = path.join(root, '.eleventy', file);
            expect(fs.statSync(built).size, file).toBe(length);
            const { format, width } = await sharp(built).metadata();
            expect(format, file).toBe('jpeg');
            expect(width, file).toBeLessThanOrEqual(1200);
        }
    });
}
