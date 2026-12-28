// The navbar of phones and tablets back at the top of the page: its background turns black at once, so the brand and the CV button take their colour of the top at once too, without a moment of dark text on black.
const { test, expect, langs } = require('./site');

for (const lang of langs) {
    test(`/${lang}/blog: the brand and the CV button change colour with the navbar back at the top`, async ({ page }) => {
        await page.setViewportSize({ width: 412, height: 823 });
        await page.goto(`/${lang}/blog`);
        await expect(page.locator('#article-shape .article-container')).toBeVisible();
        const colours = () => page.evaluate(() => ['ftco-navbar', 'index', 'nav-cv'].map(id => {
            const { color, backgroundColor } = getComputedStyle(document.getElementById(id));
            return id === 'ftco-navbar' ? backgroundColor : color;
        }));
        const top = await colours();

        await page.evaluate(() => window.scrollTo(0, 600));
        await expect(page.locator('#ftco-navbar')).toHaveClass(/(^|\s)scrolled(\s|$)/);
        expect((await colours())[0]).not.toBe(top[0]);

        // Read in the page as soon as the class goes, before a transition could end
        const back = await page.evaluate(() => new Promise(resolve => {
            const navbar = document.getElementById('ftco-navbar');
            new MutationObserver((_, observer) => {
                if (navbar.classList.contains('scrolled')) return;
                observer.disconnect();
                resolve([getComputedStyle(navbar).backgroundColor, ...['index', 'nav-cv'].map(id => getComputedStyle(document.getElementById(id)).color)]);
            }).observe(navbar, { attributeFilter: ['class'] });
            window.scrollTo(0, 0);
        }));
        expect(back).toEqual(top);
    });
}
