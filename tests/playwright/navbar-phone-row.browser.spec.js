// The navbar of the built home page on a phone: the language switcher stays on the first row, the menu button shows its icon only with its aria-label, and the CV button drops its icon under 390px.
const { test, expect, langs } = require('./site');

for (const lang of langs) {
    for (const width of [320, 360, 390, 575]) {
        test(`/${lang} at ${width}px: the navbar stays on one row`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(`/${lang}`);
            const height = await page.locator('nav.navbar').first().evaluate(el => el.getBoundingClientRect().height);
            expect(height).toBeLessThan(100);
            const toggler = await page.locator('.navbar-toggler').boundingBox();
            const pill = await page.locator('.navbar #language-switcher').boundingBox();
            expect(pill.y).toBeLessThan(toggler.y + toggler.height);
        });
    }

    for (const width of [360, 390, 412]) {
        test(`/${lang} at ${width}px: a finger on the theme or the menu button touches no other control`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(`/${lang}`);
            const boxes = await page.evaluate(() => Object.fromEntries(['.navbar-brand', '#dark-icon', '.navbar-toggler', '#nav-cv'].map(selector => {
                const { left, right, width: wide, height } = document.querySelector(selector).getBoundingClientRect();
                return [selector, { left, right, wide, height }];
            })));
            for (const [button, before, after] of [['#dark-icon', '.navbar-brand', '.navbar-toggler'], ['.navbar-toggler', '#dark-icon', '#nav-cv']]) {
                const { left, right, wide, height } = boxes[button];
                expect(wide).toBeGreaterThanOrEqual(40);
                expect(height).toBeGreaterThanOrEqual(48);
                // The 48px of a finger, centred on the button, as Lighthouse measures it; a pixel or two on a neighbour counts for nothing
                const centre = (left + right) / 2;
                expect(boxes[before].right - (centre - 24)).toBeLessThanOrEqual(4);
                expect(centre + 24 - boxes[after].left).toBeLessThanOrEqual(4);
            }
        });
    }

    test(`/${lang} at 360px in a wider font, as where Poppins has not loaded: the navbar stays on one row`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(`/${lang}`);
        // The name 14px wider, as in the sans-serif of some Linux systems
        await page.addStyleTag({ content: '.navbar-brand { padding-right: 14px; }' });
        expect(await page.locator('nav.navbar').first().evaluate(el => el.getBoundingClientRect().height)).toBeLessThan(100);
    });

    test(`/${lang} on a phone: the menu button shows its icon only and keeps its name`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.goto(`/${lang}`);
        await expect(page.locator('.navbar-toggler .navbar-toggler-label')).toBeHidden();
        await expect(page.locator('.navbar-toggler .icon-menu')).toBeVisible();
        expect(await page.locator('.navbar-toggler').getAttribute('aria-label')).toBeTruthy();
    });

    test(`/${lang} on a tablet (600px): the menu button keeps its word`, async ({ page }) => {
        await page.setViewportSize({ width: 600, height: 800 });
        await page.goto(`/${lang}`);
        await expect(page.locator('.navbar-toggler .navbar-toggler-label')).toBeVisible();
    });

    test(`/${lang} under 390px: the CV button drops its icon`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(`/${lang}`);
        await expect(page.locator('#nav-cv .icon-external-link')).toBeHidden();
        await page.setViewportSize({ width: 390, height: 800 });
        await expect(page.locator('#nav-cv .icon-external-link')).toBeVisible();
    });
}
