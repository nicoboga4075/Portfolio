// The controls of the home page that act rather than navigate are native buttons (#442): the contact bubble and the close button of its window, and the bingo button of the footer, so Enter and Space work and the close label is read; the hidden visit counter carries no aria-label.
const { test, expect } = require('./site');
const common = require('../../_data/common.json');
const contact = require('../../_data/contact.json');
const footer = require('../../_data/footer.json');

for (const lang of ['en', 'fr']) {
    test(`/${lang}: the contact bubble and its close button are buttons, worked with Enter and Space`, async ({ page }) => {
        await page.goto(`/${lang}`);
        const bubble = page.locator('#contact-icon');
        const panel = page.locator('#contact-window');
        await expect(bubble).toHaveJSProperty('tagName', 'BUTTON');
        await expect(bubble).toHaveAttribute('type', 'button');
        await expect(bubble).toHaveAccessibleName(contact.title[lang]);
        await bubble.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toBeVisible();
        await expect(bubble).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press(' ');
        await expect(panel).toBeHidden();
        await expect(bubble).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Enter');
        const close = panel.locator('.mfp-close');
        await expect(close).toHaveJSProperty('tagName', 'BUTTON');
        await expect(close).toHaveAccessibleName(common.closeLabel[lang]);
        // The target size of WCAG 2.2 AA (2.5.8): 24px at least each way
        const box = await close.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(24);
        expect(box.height).toBeGreaterThanOrEqual(24);
        await close.focus();
        await page.keyboard.press('Enter');
        await expect(panel).toBeHidden();
        await expect(bubble).toHaveAttribute('aria-expanded', 'false');
    });

    test(`/${lang}: the bingo button is a button that starts with Space and stops with Enter`, async ({ page }) => {
        await page.goto(`/${lang}`);
        const bingo = page.locator('#bingo-btn');
        await expect(bingo).toHaveJSProperty('tagName', 'BUTTON');
        await bingo.press(' ');
        await expect(bingo).toHaveText(footer[lang].bingoStop);
        await expect(bingo).toBeFocused();
        await bingo.press('Enter');
        await expect(bingo).toHaveText(footer[lang].bingoButton);
    });

    test(`/${lang}: the hidden visit counter has no aria-label`, async ({ page }) => {
        await page.goto(`/${lang}`);
        await expect(page.locator('#ftco-visitor')).not.toHaveAttribute('aria-label');
    });
}
