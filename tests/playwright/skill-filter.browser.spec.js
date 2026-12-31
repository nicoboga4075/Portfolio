// The filter of the hard skills: 16px under the tabs, each category keeping only its tools in the carousel started again, All bringing them all back, and shown with the hard skills tab only.
const { test, expect, langs, siteViewport } = require('./site');

// A mobile build leaves this section out of the home page (viewport of the templates): nothing to check there
test.skip(siteViewport !== 'desktop', 'The skills carousel is left out of a mobile build');

for (const lang of langs) {
    test(`/${lang}: the hard skills filter keeps the tools of each category, and only shows with the hard skills`, async ({ page }) => {
        // Each category starts the carousel again: more time than the default for Firefox, slow to draw the home page in software
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/${lang}`);
        await page.locator('#carousel-section').scrollIntoViewIfNeeded();
        const filter = page.locator('#hard-skills-filter');
        await expect(filter).toBeVisible();
        const gap = await page.evaluate(() => document.querySelector('#hard-skills-filter').getBoundingClientRect().top - document.querySelector('.owl-menus').getBoundingClientRect().bottom);
        expect(Math.round(gap)).toBe(16);

        const buttons = filter.locator('button');
        const items = page.locator('#hard-skills .owl-item > div');
        // The carousel starts once its section comes near the screen (carousel of js/modules/layout.js), a moment after the scroll: count its tools once it has
        await expect(page.locator('#hard-skills')).toHaveClass(/\bowl-loaded\b/);
        const total = await items.count();
        for (let button = 1; button < await buttons.count(); button++) {
            await buttons.nth(button).click();
            await expect(buttons.nth(button)).toHaveAttribute('aria-pressed', 'true');
            const category = await buttons.nth(button).getAttribute('data-filter');
            const number = Number(/\((\d+)\)/.exec(await buttons.nth(button).textContent())[1]);
            await expect(items).toHaveCount(number);
            for (const list of await items.evaluateAll(tools => tools.map(tool => tool.dataset.filter.split(' ')))) expect(list).toContain(category);
        }
        await buttons.first().click();
        await expect(items).toHaveCount(total);

        await page.locator('.owl-menu[data-target="#soft-skills"]').click();
        await expect(filter).toBeHidden();
        await page.locator('.owl-menu[data-target="#hard-skills"]').click();
        await expect(filter).toBeVisible();
    });

    test(`/${lang}: the soft skills filter keeps the cards of each family, and only shows with the soft skills`, async ({ page }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/${lang}`);
        await page.locator('#carousel-section').scrollIntoViewIfNeeded();
        const filter = page.locator('.skill-filter[data-target="#soft-skills"]');
        await expect(filter).toBeHidden();
        await page.locator('.owl-menu[data-target="#soft-skills"]').click();
        await expect(filter).toBeVisible();
        const buttons = filter.locator('button');
        const cards = page.locator('#soft-skills .owl-item > .soft-card');
        const total = await cards.count();
        for (let button = 1; button < await buttons.count(); button++) {
            await buttons.nth(button).click();
            await expect(buttons.nth(button)).toHaveAttribute('aria-pressed', 'true');
            const family = await buttons.nth(button).getAttribute('data-filter');
            const number = Number(/\((\d+)\)/.exec(await buttons.nth(button).textContent())[1]);
            await expect(cards).toHaveCount(number);
            for (const list of await cards.evaluateAll(all => all.map(card => card.dataset.filter.split(' ')))) expect(list).toContain(family);
        }
        // The padlock of a kept card still turns it over
        await cards.first().locator('.soft-card-toggle').evaluate(button => button.click());
        await expect(cards.first()).toHaveClass(/is-unlocked/);
        await buttons.first().click();
        await expect(cards).toHaveCount(total);
        await page.locator('.owl-menu[data-target="#hard-skills"]').click();
        await expect(filter).toBeHidden();
    });
}
