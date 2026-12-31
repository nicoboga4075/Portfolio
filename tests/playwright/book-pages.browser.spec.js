// The book of the About section on a desktop screen: every page holds its lines above its number, the longest list of jobs included, without scrolling.
const { test, expect, langs } = require('./site');

for (const lang of langs) {
    test(`/${lang} at 1280px keeps the lines of every page of the book clear of the page number`, async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/${lang}`);
        await expect(page.locator('.book-number').first()).toBeAttached();
        await page.evaluate(() => document.fonts.ready);
        const covered = await page.locator('.book-face:has(.book-number)').evaluateAll(faces => faces.filter(face => {
            // Offsets inside the page: the turned leaves mirror and flatten the client rectangles
            const content = face.querySelector('.book-items, .book-diploma');
            return face.scrollHeight > face.clientHeight || content.offsetTop + content.offsetHeight > face.querySelector('.book-number').offsetTop;
        }).map(face => face.querySelector('.book-title').textContent));
        expect(covered).toEqual([]);
    });
}
