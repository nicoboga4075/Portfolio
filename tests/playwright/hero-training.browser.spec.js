const { test, expect, langs, data } = require('./site');

const { training } = data('_data/hero.json');

// Common phone widths, where the badge can wrap after its label
for (const lang of langs) {
    for (const width of [320, 360, 375, 390, 412, 430]) {
        test(`the recent trainings stay on one line together in ${lang} at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(`/${lang}`);
            await page.evaluate(() => document.fonts.ready);
            const items = page.locator('.hero-training .training-item');
            await expect(items).toHaveCount(training.length);
            const boxes = await items.evaluateAll(all => all.map(item => item.getBoundingClientRect().toJSON()));
            for (const box of boxes) {
                expect(Math.abs(box.top - boxes[0].top)).toBeLessThan(2);
                expect(box.right).toBeLessThanOrEqual(width);
            }
        });
    }
}
