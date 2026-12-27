// Owl Carousel (stylesheet and script) loads only with the skills carousel: on the home page of a desktop build, never on a mobile build nor on the blog page.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { renderInclude } = require('./render');

const root = path.join(__dirname, '..', '..');
const files = { 'head-links.html': '<link rel="stylesheet" href="css/owl.carousel.css">', 'head-scripts.html': '<script defer src="js/owl.carousel.min.js"></script>' };

for (const [partial, tag] of Object.entries(files)) {
    test(`${partial} loads Owl Carousel on the home page of a desktop build only`, () => {
        expect(renderInclude(partial, { carousel: true, viewport: 'desktop' })).toContain(tag);
        expect(renderInclude(partial, { carousel: true, viewport: 'mobile' })).not.toContain('owl.carousel');
        expect(renderInclude(partial, { viewport: 'desktop' })).not.toContain('owl.carousel');
    });
}

test('the home page has the carousel in every language, the blog page has none', () => {
    const frontMatter = name => fs.readFileSync(path.join(root, name), 'utf8').split('---')[1];
    for (const lang of Object.keys(require('../../package.json').config.locales)) {
        expect(frontMatter(`index_${lang}.html`)).toMatch(/^carousel: true$/m);
        expect(frontMatter(`blog_${lang}.html`)).not.toContain('carousel');
    }
});
