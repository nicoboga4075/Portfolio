// The delivery pipeline of the Services section at the narrowest width of each of its scales (app.css): its last steps, the PWA and the Atom feed, are never cut by the right edge of the screen.
const { test, expect, langs } = require('./site');

const WIDTHS = [1400, 1420, 1470, 1520, 1536, 1570, 1620, 1670, 1720, 1770, 1920, 2000];
// Headless browsers draw no scrollbar, which takes up to this width of a real window
const SCROLLBAR = 17;

for (const lang of langs) {
    test(`/${lang} keeps the whole delivery pipeline on the screen, from a laptop to a large one`, async ({ page }) => {
        await page.goto(`/${lang}`);
        await expect(page.locator('.pipeline-section')).toBeAttached();
        await page.evaluate(() => document.fonts.ready);
        for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: 800 });
            await page.evaluate(scrollbar => { document.documentElement.style.paddingRight = `${scrollbar}px`; }, SCROLLBAR);
            await expect(page.locator('.pipeline-section')).toBeVisible();
            const right = await page.locator('.pipeline-branches .pipeline-step').evaluateAll(steps => Math.max(...steps.map(step => step.getBoundingClientRect().right)));
            expect(right, `right edge at ${width}px`).toBeLessThanOrEqual(width - SCROLLBAR);
        }
    });
}
