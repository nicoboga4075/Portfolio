// The globe of the visited countries in the counter section, in the preview build: screen readers get one figure named by its hidden caption listing the countries, the tooltip that repeats a name stays out of their reach, and the canvas keeps no role nor aria-hidden, since it takes the drag (js/modules/globe.js, tested in js/modules/globe.test.js) and an image role would make an interactive element non-interactive.
const { test, expect, data, langs, siteViewport } = require('./site');

// A mobile build leaves this section out of the home page (viewport of the templates): nothing to check there
test.skip(siteViewport !== 'desktop', 'The counter section and its globe are left out of a mobile build');

const counter = data('_data/counter.json');

for (const lang of langs) {
    test(`/${lang}: the figure of the globe is named by the visited countries, the dragged canvas keeps no aria-hidden and its tooltip is hidden from screen readers`, async ({ page }) => {
        await page.goto(`/${lang}`);
        // Its column stays hidden until scrolled to (.ftco-animate), so hidden elements are included
        const figure = page.getByRole('figure', { name: counter[lang].globeLabel, includeHidden: true });
        await expect(figure).toHaveCount(1);
        await expect(figure.locator('canvas#globe')).toHaveCount(1);
        await expect(page.locator('#globe')).not.toHaveAttribute('role');
        await expect(page.locator('#globe')).not.toHaveAttribute('aria-hidden');
        await expect(page.locator('.globe-tooltip')).toHaveAttribute('aria-hidden', 'true');
    });
}

test('the module of the globe loads only once the globe comes near the screen, then draws it', async ({ page }) => {
    const asked = [];
    page.on('request', request => asked.push(new URL(request.url()).pathname));
    await page.goto(`/${langs[0]}`, { waitUntil: 'load' });
    expect(asked).not.toContain('/js/modules/globe.js');
    await page.locator('#globe').scrollIntoViewIfNeeded();
    // createGlobe sets the size, drawGlobe paints the middle of the canvas
    await expect.poll(() => page.locator('#globe').evaluate(canvas => canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3]), { timeout: 15000 }).toBe(255);
    expect(asked).toContain('/js/modules/globe.js');
});
