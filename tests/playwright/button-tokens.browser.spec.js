// Every text button of the site shares the --btn-* tokens of css/common.css (#441): the .btn of the home page, the consent buttons of the footer and the coaching buttons, in light and dark mode; the bingo button keeps its big normal-case text on purpose.
const { test, expect } = require('./site');

const buttons = '.btn, #consent-banner .consent-button, .coaching-cta, .coaching-secondary';
const tokens = ['--btn-font-size', '--btn-font-weight', '--btn-font-style', '--btn-text-transform', '--btn-letter-spacing', '--btn-radius', '--btn-border-width'];

for (const url of ['/en', '/fr/coaching']) {
    for (const mode of ['light', 'dark']) {
        test.describe(`${url} in ${mode} mode`, () => {
            test.use({ storedConsent: null, colorScheme: mode });

            test('every text button takes its font, case, spacing, corners and border from the tokens', async ({ page }) => {
                await page.goto(url);
                const found = await page.evaluate(({ selector, names }) => {
                    const root = getComputedStyle(document.documentElement);
                    const token = Object.fromEntries(names.map(name => [name, root.getPropertyValue(name).trim()]));
                    return [...document.querySelectorAll(selector)].map(el => {
                        const style = getComputedStyle(el);
                        return {
                            id: el.id || el.className,
                            values: [style.fontSize, style.fontWeight, style.fontStyle, style.textTransform, style.letterSpacing, style.borderTopLeftRadius, style.borderTopWidth],
                            expected: [token['--btn-font-size'], token['--btn-font-weight'], token['--btn-font-style'], token['--btn-text-transform'], token['--btn-letter-spacing'], token['--btn-radius'], token['--btn-border-width']],
                            bingo: el.id === 'bingo-btn'
                        };
                    });
                }, { selector: buttons, names: tokens });
                expect(found.length).toBeGreaterThan(2);
                for (const button of found) {
                    // The bingo button: its own size, case and spacing, the corners, weight and border of every button
                    const kept = button.bingo ? [1, 2, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
                    expect(kept.map(i => button.values[i]), button.id).toEqual(kept.map(i => button.expected[i]));
                }
            });

            test('every filled button has the same fill and text colour', async ({ page }) => {
                await page.goto(url);
                const fills = await page.locator('.btn-primary:not(#hireme-section .btn-primary), #consent-banner .consent-button, .coaching-cta, .book-open').evaluateAll(list => list.map(el => {
                    el.style.transition = 'none';
                    const style = getComputedStyle(el);
                    return `${style.backgroundColor} / ${style.color}`;
                }));
                expect(fills.length).toBeGreaterThan(0);
                expect(new Set(fills).size).toBe(1);
            });
        });
    }
}
