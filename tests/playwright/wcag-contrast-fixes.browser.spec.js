// The text contrasts fixed for #439 (WCAG 2.2 AA 1.4.3, 4.5:1 for normal text, 3:1 for large text), measured on the solid colours the browser computes, in light and dark mode: the company size badge, the consent notice of the contact form, the CV button of the navbar, the projects counter and the type badge of the project cards.
const { test, expect } = require('./site');

// The WCAG contrast ratio of the computed text colour of each element against the first opaque background under it, colours read through a canvas so oklch() and color-mix() come out as sRGB
async function ratios(page, selector) {
    return page.locator(selector).evaluateAll(list => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const rgb = colour => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = colour;
            ctx.fillRect(0, 0, 1, 1);
            return [...ctx.getImageData(0, 0, 1, 1).data];
        };
        const luminance = ([r, g, b]) => [r, g, b].map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const background = el => {
            for (let node = el; node; node = node.parentElement) {
                const colour = rgb(getComputedStyle(node).backgroundColor);
                if (colour[3] === 255) return colour;
            }
            return [255, 255, 255, 255];
        };
        return list.map(el => {
            const [a, b] = [luminance(rgb(getComputedStyle(el).color)), luminance(background(el))];
            return { text: el.textContent.trim().slice(0, 30), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
        });
    });
}

const expectAtLeast = (found, need) => {
    expect(found.length).toBeGreaterThan(0);
    for (const { text, ratio } of found) expect(ratio, text).toBeGreaterThanOrEqual(need);
};

for (const mode of ['light', 'dark']) {
    test.describe(`${mode} mode`, () => {
        test.use({ colorScheme: mode, storedConsent: { services: false } });

        test('the company size badges, the consent notice of the form and the type badges of the projects reach 4.5:1', async ({ page }) => {
            await page.goto('/en');
            // The notice shows once the form is on screen, the third-party services being refused
            await page.locator('form[name="contactForm"]').scrollIntoViewIfNeeded();
            await expect(page.locator('#contact-consent')).toBeVisible();
            expectAtLeast(await ratios(page, '.company-size-badge'), 4.5);
            expectAtLeast(await ratios(page, '#contact-consent p, #contact-consent .btn-outline-primary'), 4.5);
            expectAtLeast(await ratios(page, '.project .project-type'), 4.5);
        });

        test('the projects counter, large text on its white card, reaches 4.5:1', async ({ page }) => {
            await page.goto('/en');
            expectAtLeast(await ratios(page, '#projects-count'), 4.5);
        });

        test('the CV button of the navbar reaches 4.5:1 on the black navbar of phones and on the compact one', async ({ page }) => {
            await page.setViewportSize({ width: 390, height: 800 });
            await page.goto('/en');
            expectAtLeast(await ratios(page, '#nav-cv'), 4.5);
            await page.setViewportSize({ width: 1280, height: 800 });
            await page.evaluate(() => window.scrollTo(0, 1500));
            await expect(page.locator('.ftco-navbar-light')).toHaveClass(/scrolled/);
            // Polled: the colour of a .btn eases to its new value once the navbar turns compact
            await expect.poll(async () => Math.min(...(await ratios(page, '#nav-cv')).map(found => found.ratio))).toBeGreaterThanOrEqual(4.5);
        });
    });
}
