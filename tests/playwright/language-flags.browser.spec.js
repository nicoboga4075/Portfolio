// The flags of the language switcher on the built pages: drawn above their code, without widening the pill, so the navbar keeps one row where it had one and the pill stays inside a phone screen.
const { test, expect, langs } = require('./site');

for (const lang of langs) {
    for (const width of [360, 1280]) {
        test(`/${lang} at ${width}px: each flag is above its code and the navbar stays on one row`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto(`/${lang}`);
            await expect(page.locator('#language-switcher .lang-flag')).toHaveCount(langs.length);
            for (const code of langs) {
                const link = page.locator(`#language-switcher [hreflang="${code}"]`);
                await expect(link).toHaveAccessibleName(code.toUpperCase());
                const { flag, text } = await link.evaluate(el => {
                    const range = document.createRange();
                    range.selectNodeContents(el.lastChild);
                    return { flag: el.querySelector('.lang-flag').getBoundingClientRect().bottom, text: range.getBoundingClientRect().bottom };
                });
                expect(flag).toBeLessThan(text);
            }
            expect(await page.locator('nav.navbar').first().evaluate(el => el.getBoundingClientRect().height)).toBeLessThan(100);
        });
    }

    test(`/${lang}/crm_elphicom on a phone: the pill stays inside the screen`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(`/${lang}/crm_elphicom`);
        const { x, width } = await page.locator('#language-switcher').boundingBox();
        expect(x + width).toBeLessThanOrEqual(360);
    });
}
