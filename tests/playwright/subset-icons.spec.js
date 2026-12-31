// subset-icons.mjs: the Icomoon font cut down to the icons a temporary built site names, and the skip outside the Netlify production build.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..', '..');
const script = path.join(root, 'subset-icons.mjs');
const load = () => import(pathToFileURL(script).href);
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');

// A built site with the real font and its stylesheet: an icon in a page, one in a script, one in a stylesheet, a class that is not an icon of the font, and one named by a vendored script only
function site(page = '<i class="icon-heart"></i><i class="icon-chess"></i>') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'subset-icons-'));
    for (const folder of ['css', 'js/modules', 'fonts/icomoon']) {
        fs.mkdirSync(path.join(dir, folder), { recursive: true });
    }
    fs.copyFileSync(path.join(root, 'css', 'icomoon.css'), path.join(dir, 'css', 'icomoon.css'));
    fs.copyFileSync(path.join(root, 'fonts', 'icomoon', 'icomoon.woff2'), path.join(dir, 'fonts', 'icomoon', 'icomoon.woff2'));
    fs.writeFileSync(path.join(dir, 'index_en.html'), page);
    fs.writeFileSync(path.join(dir, 'js', 'modules', 'blog.js'), page && "button.className = 'icon-search';");
    fs.writeFileSync(path.join(dir, 'js', 'plugin.min.js'), "'icon-car'");
    fs.writeFileSync(path.join(dir, 'css', 'app.css'), page && '.icon-lock { color: red; }');
    return dir;
}

test.describe('subset-icons', () => {
    test('finds the icons of the pages, the scripts and the stylesheets, never those of the vendored files', async () => {
        const { usedIcons } = await load();
        const dir = site();
        try {
            expect([...usedIcons(dir)].sort()).toEqual(['icon-chess', 'icon-heart', 'icon-lock', 'icon-search']);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('reads the character of every name of an icon', async () => {
        const { iconCharacters } = await load();
        const characters = iconCharacters(String.raw`.icon-a:before{content:"\f069"}.icon-b:before,.icon-c:before{content:"\e9ab"}.icon-d{color:red}`);
        expect([...characters]).toEqual([['icon-a', '\u{f069}'], ['icon-b', '\u{e9ab}'], ['icon-c', '\u{e9ab}']]);
    });

    test('drops the rules of the unused icons only, one name of a shared rule at a time', async () => {
        const { dropUnusedRules } = await load();
        const css = String.raw`@font-face{font-family:'Icomoon'}[class^="icon-"],[class*=" icon-"]{line-height:1}.icon-a:before{content:"\f069"}.icon-b:before,.icon-c:before{content:"\e9ab"}.icon-d:before{content:"\e9ac"}.icon-d{color:red}`;
        expect(dropUnusedRules(css, new Set(['icon-a', 'icon-c']))).toBe(String.raw`@font-face{font-family:'Icomoon'}[class^="icon-"],[class*=" icon-"]{line-height:1}.icon-a:before{content:"\f069"}.icon-c:before{content:"\e9ab"}.icon-d{color:red}`);
    });

    test('keeps a block of rules and the text after the last one, and stays fast on a long text without braces', async () => {
        const { dropUnusedRules } = await load();
        const css = '@media print{.a{color:red}}.icon-a:before{content:"a"}/* end */';
        expect(dropUnusedRules(css, new Set())).toBe('@media print{.a{color:red}}/* end */');
        const long = 'a'.repeat(200_000);
        const start = performance.now();
        expect(dropUnusedRules(long, new Set())).toBe(long);
        expect(performance.now() - start).toBeLessThan(1000);
    });

    test('writes a smaller font named after its content, points the stylesheet to it and keeps the full one', async () => {
        const { subsetIcons } = await load();
        const dir = site();
        try {
            const { url, icons, before, after } = await subsetIcons(dir);
            expect(url).toMatch(/^\/fonts\/icomoon\/icomoon-[\da-f]{10}\.woff2$/);
            expect(icons).toBe(3);
            expect(after).toBeLessThan(before / 10);
            expect(fs.readFileSync(path.join(dir, url)).subarray(0, 4).toString()).toBe('wOF2');
            expect(fs.statSync(path.join(dir, 'fonts', 'icomoon', 'icomoon.woff2')).size).toBe(before);
            // The stylesheet keeps its @font-face, with the address of the new font, its base rule and the rules of the icons used, in their order, and nothing else
            const css = read(root, 'css', 'icomoon.css');
            const base = css.slice(0, css.indexOf('.icon-asterisk:before'));
            expect(read(dir, 'css', 'icomoon.css')).toBe(`${base.replace('/fonts/icomoon/icomoon.woff2', url)}${['search', 'heart', 'lock'].map(name => css.match(new RegExp(`\\.icon-${name}:before\\{[^}]*\\}`))[0]).join('')}`);
            // Run again on its own output, it stops rather than cut a font already cut
            await expect(subsetIcons(dir)).rejects.toThrow('is not in css/icomoon.css');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('stops the build when the site names no icon, rather than publish an empty font', async () => {
        const { subsetIcons } = await load();
        const dir = site('');
        try {
            await expect(subsetIcons(dir)).rejects.toThrow('no icon');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('never lets a page or a script put the class of an icon together, which the search would miss', () => {
        const files = execFileSync('git', ['ls-files', '*.html', '*.njk', 'js/*.js', 'js/modules/*.js', '_data/*.json'], { cwd: root, encoding: 'utf8' }).split('\n').filter(file => file && !file.endsWith('.min.js') && !file.startsWith('tests/') && fs.existsSync(path.join(root, file)));
        const built = files.filter(file => /\bicon-(?:\$\{|['"`]\s*\+)/.test(read(root, file)));
        expect(built).toEqual([]);
    });

    test('skips outside the Netlify production build', () => {
        const env = { ...process.env };
        delete env.CONTEXT;
        execFileSync(process.execPath, [script], { env, cwd: root, stdio: 'ignore' });
        expect(read(root, 'css', 'icomoon.css')).toContain("url('/fonts/icomoon/icomoon.woff2')");
    });
});
