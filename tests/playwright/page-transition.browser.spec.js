// The cross-fade between two pages of the site (@view-transition of css/common.css), on the switch of language of the home page: the hero of the new page is there from the first frame of the fade, keeps its entrance on a page opened directly, and a visitor who asks for less motion gets no fade.
const { test, expect, langs } = require('./site');

const [from, to] = langs;

const switchLanguage = async page => {
    await page.goto(`/${from}`);
    await page.locator(`#language-switcher [hreflang="${to}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', to);
};
const heroAnimation = page => page.locator('#home-section .ftco-animate').evaluate(element => getComputedStyle(element).animationName);

test('the hero of the page that fades in is shown at once, with no entrance of its own', async ({ page }) => {
    await switchLanguage(page);
    await expect(page.locator('html')).toHaveClass(/page-faded/);
    const hero = page.locator('#home-section .ftco-animate');
    // Once app.js has revealed it too, so its fadeInUp does not play after the fade
    await expect(hero).toHaveClass(/ftco-animated/);
    await expect(hero).toHaveCSS('opacity', '1');
    expect(await heroAnimation(page)).toBe('none');
});

test('the hero keeps its entrance on a page opened directly', async ({ page }) => {
    await page.goto(`/${from}`);
    await expect(page.locator('#home-section .ftco-animate')).toHaveClass(/ftco-animated/);
    await expect(page.locator('html')).not.toHaveClass(/page-faded/);
    expect(await heroAnimation(page)).toBe('fadeInUp');
});

test('no fade for a visitor who asks for less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await switchLanguage(page);
    await expect(page.locator('#home-section .ftco-animate')).toHaveClass(/ftco-animated/);
    await expect(page.locator('html')).not.toHaveClass(/page-faded/);
});
