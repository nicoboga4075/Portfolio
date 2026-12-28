// compress-articles.mjs: the brotli copy of each article of a temporary built site, and the skip outside the Netlify production build.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { brotliDecompressSync } = require('node:zlib');

const root = path.join(__dirname, '..', '..');
const script = path.join(root, 'compress-articles.mjs');
const html = '<h1>Définition</h1>'.repeat(50);

// A built site with a home page, a project and an article, next to a file of articles/ that is no page
function site() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compress-articles-'));
    for (const folder of ['articles', 'projects']) fs.mkdirSync(path.join(dir, folder));
    for (const file of ['index_en.html', 'projects/crm_fr.html', 'articles/mcs_fr.html', 'articles/articles.11tydata.js']) fs.writeFileSync(path.join(dir, file), html);
    return dir;
}

const compressedFiles = dir => fs.readdirSync(dir, { recursive: true }).map(file => String(file).replaceAll('\\', '/')).filter(file => file.endsWith('.br'));

test.describe('compress-articles', () => {
    test('writes a smaller brotli copy of the articles only, and leaves them as they are', async () => {
        const { compressArticles } = await import(pathToFileURL(script).href);
        const dir = site();
        try {
            expect(compressArticles(dir)).toBe(1);
            expect(compressedFiles(dir)).toEqual(['articles/mcs_fr.html.br']);
            const copy = fs.readFileSync(path.join(dir, 'articles', 'mcs_fr.html.br'));
            expect(copy.length).toBeLessThan(html.length);
            expect(brotliDecompressSync(copy).toString()).toBe(html);
            expect(fs.readFileSync(path.join(dir, 'articles', 'mcs_fr.html'), 'utf8')).toBe(html);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('skips outside the Netlify production build, and runs on the folder of reports/ it is given', () => {
        const dir = site();
        const moved = path.join(root, 'reports', `compress-articles-${process.pid}`);
        try {
            const env = { ...process.env };
            delete env.CONTEXT;
            execFileSync(process.execPath, [script], { env, cwd: root, stdio: 'ignore' });
            expect(compressedFiles(path.join(root, 'articles'))).toEqual([]);
            fs.cpSync(dir, moved, { recursive: true });
            execFileSync(process.execPath, [script, path.relative(root, moved)], { env, cwd: root, stdio: 'ignore' });
            expect(compressedFiles(moved)).toEqual(['articles/mcs_fr.html.br']);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
            fs.rmSync(moved, { recursive: true, force: true });
        }
    });
});
