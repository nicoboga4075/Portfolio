// The question mark after the Voltaire level of the coaching page is a button, so the keyboard reaches it, with the level explanation in a tooltip for screen readers and a bubble on hover or focus, in English and French.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');

test.describe('coaching Voltaire level tip', () => {
    for (const lang of ['en', 'fr']) {
        test(`is a button with its label, icon and tooltip text on the ${lang} coaching page`, () => {
            const html = fs.readFileSync(path.join(root, `coaching_${lang}.html`), 'utf8');
            const tips = html.match(/<button type="button" class="coaching-tip">[\s\S]*?<\/button>/g) || [];
            expect(tips).toHaveLength(1);
            expect(tips[0]).toContain('<span class="sr-only">');
            expect(tips[0]).toContain('coaching-icons.svg#help');
            expect(tips[0]).toContain(`<span class="coaching-tip-text" role="tooltip">`);
            expect(tips[0]).toContain("levelTip[page.fileSlug.slice(-2)]");
            expect(html).not.toMatch(/<span class="coaching-tip"/);
        });
    }

    test('styles the button without its own look and shows the bubble on hover and keyboard focus', () => {
        const css = fs.readFileSync(path.join(root, 'css', 'standalone.css'), 'utf8');
        const rule = css.match(/\.coaching-tip \{([^}]*)\}/)[1];
        expect(rule).toMatch(/padding:\s*0/);
        expect(rule).toMatch(/border:\s*0/);
        expect(rule).toMatch(/background:\s*none/);
        expect(rule).toMatch(/font:\s*inherit/);
        expect(css).toMatch(/\.coaching-tip:hover \.coaching-tip-text,\s*\.coaching-tip:focus-visible \.coaching-tip-text/);
    });
});
