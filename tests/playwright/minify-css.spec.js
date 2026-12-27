// minify-css.mjs: the stylesheets of a temporary built site minified, the vendored *.min.css left alone, and the skip outside the Netlify production build.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..', '..');
const script = path.join(root, 'minify-css.mjs');
const load = () => import(pathToFileURL(script).href);

// A built site holding the given stylesheets
function site(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minify-css-'));
    fs.mkdirSync(path.join(dir, 'css'));
    for (const [name, source] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'css', name), source);
    return dir;
}

test.describe('minify-css', () => {
    test('minifies the stylesheets of the site, never a vendored *.min.css', async () => {
        const { minifyCss } = await load();
        const vendored = '.a {\n    color: red;\n}\n';
        const dir = site({ 'app.css': '/* A comment */\n.a {\n    -webkit-user-select: none;\n    user-select: none;\n}\n', 'lib.min.css': vendored });
        try {
            const { files, before, after } = minifyCss(dir);
            expect(files).toEqual(['app.css']);
            expect(after).toBeLessThan(before);
            // The prefixed declaration stays
            expect(fs.readFileSync(path.join(dir, 'css', 'app.css'), 'utf8')).toBe('.a{-webkit-user-select:none;user-select:none}');
            expect(fs.readFileSync(path.join(dir, 'css', 'lib.min.css'), 'utf8')).toBe(vendored);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('reads every stylesheet of the site and makes the largest one a quarter smaller at least', async () => {
        const { minifyCss } = await load();
        const names = fs.readdirSync(path.join(root, 'css')).filter(name => name.endsWith('.css'));
        const dir = site(Object.fromEntries(names.map(name => [name, fs.readFileSync(path.join(root, 'css', name))])));
        try {
            expect(minifyCss(dir).files).toEqual(names.filter(name => !name.endsWith('.min.css')));
            expect(fs.statSync(path.join(dir, 'css', 'app.css')).size).toBeLessThan(fs.statSync(path.join(root, 'css', 'app.css')).size * 0.75);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('stops the build on a stylesheet it cannot read', async () => {
        const { minifyCss } = await load();
        const dir = site({ 'app.css': '.a { color: red; } }' });
        try {
            expect(() => minifyCss(dir)).toThrow();
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('skips outside the Netlify production build, and runs on the folder of reports/ it is given', () => {
        const source = '.a {\n    color: red;\n}\n';
        const dir = site({ 'app.css': source });
        const moved = path.join(root, 'reports', `minify-css-${process.pid}`);
        try {
            const env = { ...process.env };
            delete env.CONTEXT;
            const tracked = path.join(root, 'css', 'app.css');
            const before = fs.readFileSync(tracked, 'utf8');
            execFileSync(process.execPath, [script], { env, cwd: root, stdio: 'ignore' });
            expect(fs.readFileSync(tracked, 'utf8')).toBe(before);
            fs.cpSync(dir, moved, { recursive: true });
            execFileSync(process.execPath, [script, path.relative(root, moved)], { env, cwd: root, stdio: 'ignore' });
            expect(fs.readFileSync(path.join(moved, 'css', 'app.css'), 'utf8')).toBe('.a{color:red}');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
            fs.rmSync(moved, { recursive: true, force: true });
        }
    });
});
