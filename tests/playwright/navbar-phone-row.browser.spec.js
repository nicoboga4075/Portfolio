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
