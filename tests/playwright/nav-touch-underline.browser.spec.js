// The home menu under a finger: a touch screen keeps the last touched point hovered, and the items move when the page scrolls to the section, so the line of the hover showed next to the one of the highlighted item. The open menu also makes the navbar taller than the line the scrollspy reads, which highlighted the section before.
const { test, expect } = require('./site');

// A phone as its browser reports it, with no hover; Firefox has no mobile emulation
test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: async ({ browserName }, use) => use(browserName !== 'firefox') });

for (const section of ['services-section', 'projects-section', 'blog-section']) {
    test(`a tap on the menu link to ${section} underlines that link alone`, async ({ page, browserName }) => {
        // Playwright has no isMobile for Firefox, so it can't show the page as the phone where the bug was seen; Chromium and WebKit can
        test.skip(browserName === 'firefox', 'No mobile emulation in Firefox');
        await page.goto('/en');
        await page.locator('.navbar-toggler').tap();
        await expect(page.locator('#ftco-nav')).toHaveClass(/\bshow\b/);
        await page.locator(`#ftco-nav a[href="#${section}"]`).tap();
        await expect(page.locator('#ftco-nav .nav-link.active')).toHaveAttribute('href', `#${section}`);
        // The links whose line is drawn, a menu with two labels having one line per label
        const underlined = () => page.locator('#ftco-nav .nav-link').evaluateAll(links => links.filter(link => [...link.querySelectorAll('span')].some(span => getComputedStyle(span, '::before').transform !== 'matrix(0, 0, 0, 1, 0, 0)')).filter(link => link.offsetParent).map(link => link.getAttribute('href')));
        await expect.poll(underlined).toEqual([`#${section}`]);
    });
}
