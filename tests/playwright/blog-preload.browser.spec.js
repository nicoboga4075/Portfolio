// The article of a bare /blog, with its stylesheet and script, preloaded by _includes/head-links.html, then used by js/app.js without a second download.
const { test, expect, langs } = require('./site');

for (const lang of langs) {
    test(`loads the default article, its stylesheet and its script once on the blog page in ${lang}`, async ({ page, browserName }) => {
        const requests = [];
        page.on('request', request => requests.push(new URL(request.url())));
        await page.goto(`/${lang}/blog`);
        await expect(page.locator('#article-shape .article-container')).toBeVisible();
        const articles = requests.filter(url => url.pathname.endsWith('/functions/article')).map(url => url.searchParams.get('filename'));
        // WebKit never hands a preload to fetch(), whatever the cache headers: it asks for the article a second time, as if it were not preloaded
        expect(articles).toEqual(Array(browserName === 'webkit' ? 2 : 1).fill(`presentation_${lang}.html`));
        for (const file of ['/css/standalone.css', '/js/standalone.js']) {
            expect(requests.filter(url => url.pathname === file), file).toHaveLength(1);
        }
        // Preloaded, the stylesheet still applies once the article is there
        await expect(page.locator('link[rel="stylesheet"][href="css/standalone.css"]')).toHaveCount(1);
    });
}
