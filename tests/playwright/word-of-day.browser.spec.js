// The word of the day of the Android app on the built site: absent from a browser, and in the app, where a stand-in plays the Local Notifications plugin of Capacitor, a panel under the presentation of the home page, in the footer of the others, with its menu, that sets the notifications and opens the definition in the article of the blog.
const { test, expect, data, langs } = require('./site');

const texts = data('_data/wordOfDay.json');

// What Capacitor puts in the page of the app before its scripts run, the notifications set kept in window.pendingWords
function fakeApp() {
    window.pendingWords = [];
    window.Capacitor = {
        Plugins: {
            LocalNotifications: {
                addListener: () => {},
                requestPermissions: async () => ({ display: 'granted' }),
                createChannel: async () => {},
                getPending: async () => ({ notifications: window.pendingWords }),
                cancel: async () => { window.pendingWords = []; },
                schedule: async ({ notifications }) => { window.pendingWords = notifications; }
            }
        }
    };
}

for (const lang of langs) {
    test(`/${lang} in a browser: no panel, and its script is never asked for`, async ({ page }) => {
        const asked = [];
        page.on('request', request => asked.push(request.url()));
        await page.goto(`/${lang}`, { waitUntil: 'load' });
        await expect(page.locator('#word-of-day')).toBeHidden();
        await expect(page.locator('#word-of-day-link')).toHaveCount(0);
        expect(asked.filter(url => /word-of-day|glossary_/.test(url))).toEqual([]);
    });

    test(`/${lang} in the app: the word of today, 30 notifications once turned on, none once turned off`, async ({ page, browserName }) => {
        // The app shows the site in the web view of Android, which is Chromium: nothing to check in another browser
        test.skip(browserName !== 'chromium', 'The web view of Android is Chromium');
        await page.addInitScript(fakeApp);
        await page.goto(`/${lang}`);
        await expect(page.locator('#word-of-day h2')).toHaveText(texts.title[lang]);
        await expect(page.locator('#word-of-day-term')).not.toBeEmpty();
        await expect(page.locator('#word-of-day-toggle')).toHaveText(texts.turnOn[lang]);
        await page.locator('#word-of-day-toggle').click();
        await expect(page.locator('#word-of-day-status')).toHaveText(texts.on[lang].replace('{time}', '09:00'));
        const pending = () => page.evaluate(() => window.pendingWords);
        expect(await pending()).toHaveLength(30);
        expect((await pending())[0].title).toContain(texts.notification[lang].replace('{term}', ''));
        await page.locator('#word-of-day-toggle').click();
        await expect(page.locator('#word-of-day-status')).toHaveText(texts.off[lang]);
        expect(await pending()).toEqual([]);
    });

    test(`/${lang} in the app: its menu leads to the panel, under the presentation of the home page and in the footer of the blog, and the other menus keep their sections`, async ({ page, browserName }) => {
        // The app shows the site in the web view of Android, which is Chromium: nothing to check in another browser
        test.skip(browserName !== 'chromium', 'The web view of Android is Chromium');
        await page.addInitScript(fakeApp);
        for (const [path, place] of [[`/${lang}`, '#home-section + #word-of-day'], [`/${lang}/blog`, '#ftco-footer #word-of-day']]) {
            await page.goto(path);
            await expect(page.locator('#word-of-day')).toHaveCount(1);
            const menu = page.locator('#word-of-day-link');
            await expect(menu).toHaveText(texts.menu[lang]);
            await expect(page.locator('#ftco-nav .nav-link').nth(2)).toHaveAttribute('href', /#about-section$/);
            await menu.click();
            await expect(page.locator(place).locator('h2')).toBeInViewport({ timeout: 10_000 });
        }
    });

    test(`/${lang} in the app on a phone: its menu folds the open one and the page stays still on the panel`, async ({ page, browserName }) => {
        // The app shows the site in the web view of Android, which is Chromium: nothing to check in another browser
        test.skip(browserName !== 'chromium', 'The web view of Android is Chromium');
        await page.setViewportSize({ width: 360, height: 592 });
        await page.addInitScript(fakeApp);
        await page.goto(`/${lang}`);
        await page.locator('.navbar-toggler').click();
        await expect(page.locator('#ftco-nav')).toHaveClass(/\bshow\b/);
        await page.locator('#word-of-day-link').click();
        await expect(page.locator('#ftco-nav')).not.toHaveClass(/\bshow\b/);
        await expect(page.locator('#word-of-day h2')).toBeInViewport({ timeout: 10_000 });
        // Past the scroll of half a second: the page would shake for 3 seconds with the menu left open
        await page.waitForTimeout(1000);
        const places = await page.evaluate(async () => {
            const seen = new Set();
            for (let i = 0; i < 40; i++) {
                await new Promise(resolve => requestAnimationFrame(resolve));
                seen.add(Math.round(window.scrollY));
            }
            return [...seen];
        });
        expect(places).toHaveLength(1);
    });

    test(`/${lang} in the app: the word opens its definition in the article of the blog`, async ({ page, browserName }) => {
        // The app shows the site in the web view of Android, which is Chromium: nothing to check in another browser
        test.skip(browserName !== 'chromium', 'The web view of Android is Chromium');
        await page.addInitScript(fakeApp);
        await page.goto(`/${lang}`);
        const term = await page.locator('#word-of-day-term').textContent();
        await page.locator('#word-of-day-term').click();
        await expect(page).toHaveURL(new RegExp(`/${lang}/blog`));
        const opened = page.locator('.accordion .card:has(> input:checked)');
        await expect(opened).toHaveCount(1);
        await expect(opened.locator('label')).toHaveText(term);
        await expect(opened).toBeInViewport({ timeout: 10_000 });
    });
}
