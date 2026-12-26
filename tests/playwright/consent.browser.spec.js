// The consent banner of the preview build, as a first-time visitor sees it: shown on every page with the third-party services only (Google Analytics is built in production alone), each choice kept, the Google scripts of the contact form, Calendly and Botpress loaded only once the services are allowed.
const { test, expect, data, siteViewport } = require('./site');

const consent = data('_data/consent.json');
// The hosts of the third-party services of the banner: Google (reCAPTCHA, sign-in, API client), Calendly and Botpress
const thirdParty = url => /(^|\.)(google\.com|calendly\.com|botpress\.cloud|bpcontent\.cloud)$/.test(url.hostname);

test.use({ storedConsent: null });

// The third-party requests of the page, answered empty so that nothing leaves the machine
async function recordThirdParty(page) {
    const requested = [];
    await page.route(thirdParty, route => {
        requested.push(route.request().url());
        return route.fulfill({ contentType: 'text/javascript', body: '' });
    });
    return requested;
}

for (const path of ['/en', '/fr/blog', '/en/policy']) {
    test(`${path} parses the banner and runs consent.js at the top of the body, before the navbar and the content, so a first visit paints it with the first paint`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('#consent-banner')).toBeVisible();
        const order = await page.evaluate(() => [...document.body.children].map(el => el.id || (el.tagName === 'SCRIPT' ? el.getAttribute('src') : el.tagName.toLowerCase())));
        const banner = order.indexOf('consent-banner');
        expect(order[banner + 1]).toBe('js/consent.js');
        expect(banner).toBeLessThan(order.indexOf('ftco-main'));
        expect(banner).toBeLessThanOrEqual(2);
    });
}

test('offers the third-party services alone in the preview build, every box unticked, and keeps a refusal', async ({ page }) => {
    await page.goto('/fr/policy');
    const banner = page.locator('#consent-banner');
    await expect(banner).toBeVisible();
    await expect(banner.locator('input[name="consent"]')).toHaveCount(1);
    await expect(banner.locator('input[value="services"]')).not.toBeChecked();
    await banner.getByRole('button', { name: consent.fr.refuse }).click();
    await expect(banner).toBeHidden();
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('consent')))).toEqual({ services: false, date: expect.any(Number) });
    await page.reload();
    await expect(banner).toBeHidden();
    await page.locator('#consent-manage').click();
    await expect(banner).toBeVisible();
});

test('loads no Google script with the contact form until the services are allowed from its notice', async ({ page }) => {
    // The contact form sits in the contact section, which a mobile build leaves out
    test.skip(siteViewport !== 'desktop', 'The contact section is left out of a mobile build');
    const requested = await recordThirdParty(page);
    await page.goto('/en');
    await page.locator('#consent-banner').getByRole('button', { name: consent.en.refuse }).click();
    await page.locator('form[name="contactForm"]').scrollIntoViewIfNeeded();
    const notice = page.locator('#contact-consent');
    await expect(notice).toBeVisible();
    expect(requested).toEqual([]);
    await notice.getByRole('button', { name: consent.en.allow }).click();
    await expect(notice).toBeHidden();
    await expect.poll(() => requested.some(url => url.includes('recaptcha/api.js'))).toBe(true);
});

test('asks in the banner before Calendly, and opens it once the services are allowed there', async ({ page }) => {
    // The Calendly button sits in the contact section, which a mobile build leaves out
    test.skip(siteViewport !== 'desktop', 'The contact section is left out of a mobile build');
    const requested = await recordThirdParty(page);
    await page.goto('/en');
    const banner = page.locator('#consent-banner');
    await banner.getByRole('button', { name: consent.en.refuse }).click();
    // Its section fades in once scrolled to (.ftco-animate)
    await page.locator('#calendly-cta').scrollIntoViewIfNeeded();
    await page.locator('#calendly-cta').click();
    await expect(banner).toBeVisible();
    await expect(banner.locator('input[value="services"]')).toBeFocused();
    expect(requested).toEqual([]);
    await banner.locator('input[value="services"]').check();
    await banner.getByRole('button', { name: consent.en.save }).click();
    // The host itself, not a substring of the address that any host could hold (CodeQL js/incomplete-url-substring-sanitization)
    await expect.poll(() => requested.some(url => /(^|\.)calendly\.com$/.test(new URL(url).hostname))).toBe(true);
});

test('gives each text of the banner its black background, so a contrast check never reads the hero behind the fixed banner', async ({ page }) => {
    await page.goto('/en');
    const banner = page.locator('#consent-banner');
    await expect(banner).toBeVisible();
    const backgrounds = await banner.locator('p, a, span, legend').evaluateAll(elements => [...new Set(elements.map(element => getComputedStyle(element).backgroundColor))]);
    expect(backgrounds).toEqual(['rgb(0, 0, 0)']);
});
