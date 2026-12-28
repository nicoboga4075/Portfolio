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
    test(`${path} parses the banner at the top of the body and loads consent.js deferred, first of the scripts of the head`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('#consent-banner')).toBeVisible();
        const layout = await page.evaluate(() => ({
            body: [...document.body.children].map(el => el.id || el.tagName.toLowerCase()),
            scripts: [...document.head.querySelectorAll('script[src]')].map(script => ({ src: script.getAttribute('src'), defer: script.defer })),
            pending: document.documentElement.classList.contains('consent-pending')
        }));
        expect(layout.body.indexOf('consent-banner')).toBeLessThanOrEqual(2);
        expect(layout.body.indexOf('consent-banner')).toBeLessThan(layout.body.indexOf('ftco-main'));
        expect(layout.scripts[0]).toEqual({ src: 'js/consent.js', defer: true });
        // consent.js took over the banner from the inline script of the head
        expect(layout.pending).toBe(false);
    });
}

test('shows the banner of a first visit with the first paint, without waiting for consent.js, and keeps it hidden once a choice is stored', async ({ page }) => {
    await page.route('**/js/consent.js', route => route.abort());
    await page.goto('/en/policy');
    await expect(page.locator('#consent-banner')).toBeVisible();
    await page.evaluate(() => localStorage.setItem('consent', JSON.stringify({ services: false, date: Date.now() })));
    await page.reload();
    await expect(page.locator('#consent-banner')).toBeHidden();
    // A choice older than 6 months asks again
    await page.evaluate(() => localStorage.setItem('consent', JSON.stringify({ services: false, date: Date.now() - 183 * 24 * 60 * 60 * 1000 })));
    await page.reload();
    await expect(page.locator('#consent-banner')).toBeVisible();
});

test('keeps the banner hidden while the page has only arrived up to the middle of it, so it is never painted cut', async ({ page }) => {
    await page.route('**/js/consent.js', route => route.abort());
    await page.route('**/en/policy', async route => {
        const response = await route.fetch();
        const html = await response.text();
        await route.fulfill({ response, body: html.slice(0, html.indexOf('data-consent="custom"')) });
    });
    await page.goto('/en/policy');
    await expect(page.locator('#consent-banner .consent-text')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.classList.contains('consent-pending'))).toBe(true);
    await expect(page.locator('#consent-banner')).toBeHidden();
});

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
