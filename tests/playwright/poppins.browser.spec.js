// Poppins is hosted on the site and preloaded by every page (_includes/base.njk, css/common.css): no request to Google Fonts, the four weights there, and no text that shifts when the font or an article image arrives.
const { test, expect } = require('./site');

const weights = [400, 500, 600, 700];

for (const url of ['/en', '/fr/blog', '/en/terms', '/fr/ebatisoft']) {
    test(`${url} loads the four weights of Poppins from the site only`, async ({ page }) => {
        const fonts = [];
        page.on('request', request => {
            if (/fonts\.(googleapis|gstatic)\.com|\/fonts\/poppins\//.test(request.url())) fonts.push(new URL(request.url()).pathname);
        });
        await page.goto(url);
        const loaded = await page.evaluate(async list => {
            const faces = await Promise.all(list.map(weight => document.fonts.load(`${weight} 16px Poppins`, 'é')));
            return faces.map(found => found.length);
        }, weights);
        expect(loaded).toEqual([1, 1, 1, 1]);
        expect([...new Set(fonts)].sort()).toEqual(weights.map(weight => `/fonts/poppins/poppins-${weight}.woff2`));
    });
}

test('the text of the terms page does not shift while it loads', async ({ page, browserName }) => {
    // Only Chromium measures the layout shifts
    test.skip(browserName !== 'chromium');
    await page.addInitScript(() => {
        window.shift = 0;
        new PerformanceObserver(list => list.getEntries().forEach(entry => { window.shift += entry.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    await page.setViewportSize({ width: 1350, height: 940 });
    await page.goto('/en/terms');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.shift)).toBeLessThan(0.1);
});

test('a late Poppins never replaces the text already shown', async ({ page }) => {
    await page.goto('/en/terms');
    // Read from the stylesheets: where Poppins is installed on the computer, a late font moves the text all the same
    const displays = await page.evaluate(() => [...document.fonts].filter(face => face.family.replaceAll(/["']/g, '') === 'Poppins').map(face => face.display));
    expect(displays.length).toBeGreaterThanOrEqual(weights.length);
    expect(new Set(displays)).toEqual(new Set(['optional']));
});

for (const [article, id] of [['sur-quels-criteres-choisir-une-agence-web', 'programming'], ['mcs', 'mcs-design'], ['mcs', 'mcs-example']]) {
    test(`the image ${id} of an article keeps its room before its picture loads`, async ({ page }) => {
        // Without standalone.js, the image never gets its src
        await page.route('**/js/standalone.js', route => route.abort());
        await page.setViewportSize({ width: 1350, height: 940 });
        await page.goto(`/articles/${article}_en.html`);
        const image = page.locator(`#${id}`);
        await expect(image).not.toHaveAttribute('src');
        const ratio = await image.evaluate(img => Number(img.getAttribute('width')) / Number(img.getAttribute('height')));
        const box = await image.boundingBox();
        expect(box.width).toBeGreaterThan(700);
        expect(Math.abs(box.height - box.width / ratio)).toBeLessThan(1);
    });
}
