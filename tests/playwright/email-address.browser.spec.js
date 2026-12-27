// The e-mail address of the author, hidden from address harvesters: never in clear in the HTML of the preview build, written encoded by the build and shown in clear by js/common.js once the page runs.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect, data } = require('./site');

const email = data('package.json').author.email;
const built = path.join(__dirname, '..', '..', '.eleventy');

// Every HTML file of the preview build, the articles and project pages included
function builtPages(dir = built) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) return ['css', 'js', 'images', 'docs', 'fonts'].includes(entry.name) ? [] : builtPages(file);
        return entry.name.endsWith('.html') ? [file] : [];
    });
}

test('no built page holds the address in clear', () => {
    const pages = builtPages();
    expect(pages.length).toBeGreaterThan(10);
    const leaking = pages.filter(file => fs.readFileSync(file, 'utf8').includes(email)).map(file => path.relative(built, file));
    expect(leaking).toEqual([]);
});

for (const url of ['/en', '/fr/policy', '/en/terms']) {
    test(`${url} shows the address in clear once the page runs`, async ({ page }) => {
        await page.goto(url);
        const spans = page.locator('.email-address');
        expect(await spans.count()).toBeGreaterThan(0);
        for (const text of await spans.allTextContents()) expect(text).toBe(email);
    });
}

test('the address takes the room kept for it: nothing moves when it shows', async ({ page }) => {
    // The hidden characters the build writes in the span, read in the built page since js/common.js replaces them
    const space = /<span class="?email-space"?>([^<]+)<\/span>/.exec(fs.readFileSync(path.join(built, 'policy_en.html'), 'utf8'))?.[1];
    expect(space).toHaveLength(email.length);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/en/policy');
    await expect(page.locator('.email-address').first()).toHaveText(email);
    const heights = () => page.locator('p:has(.email-address)').evaluateAll(paragraphs => paragraphs.map(paragraph => paragraph.offsetHeight));
    const shown = await heights();
    expect(shown.length).toBeGreaterThan(0);
    await page.locator('.email-address').evaluateAll((spans, text) => spans.forEach(span => {
        const kept = document.createElement('span');
        kept.className = 'email-space';
        kept.textContent = text;
        span.replaceChildren(kept);
    }), space);
    await expect(page.locator('.email-space').first()).toBeHidden();
    expect(await heights()).toEqual(shown);
});
