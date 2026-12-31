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

// A built site holding the given stylesheets, page and script
function site(files, page = '', code = '') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minify-css-'));
    for (const folder of ['css', 'js/modules']) fs.mkdirSync(path.join(dir, folder), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index_en.html'), page);
    fs.writeFileSync(path.join(dir, 'js', 'modules', 'page.js'), code);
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

    test('cuts Bootstrap down to the rules the pages and the scripts may use', async () => {
        const { minifyCss } = await load();
        const css = 'body{margin:0}.btn,.card{color:red}.btn .unused{color:red}.show{color:red}.bs-tooltip-top{color:red}#unused{color:red}a:not(.unused){color:red}[class*=col-]{color:red}@media (width>=1px){.unused{color:red}.btn{color:#00f}}@media print{.unused{color:red}}';
        const dir = site({ 'bootstrap.min.css': css, 'app.css': '.unused{color:red}' }, '<a class="btn btn-lg">Hi</a>', "tip.addClass('bs-tooltip-' + placement).addClass('show')");
        try {
            minifyCss(dir);
            expect(fs.readFileSync(path.join(dir, 'css', 'bootstrap.min.css'), 'utf8')).toBe('body{margin:0}.btn,.show,.bs-tooltip-top,a:not(.unused),[class*=col-]{color:red}@media (width>=1px){.btn{color:#00f}}');
            // The stylesheets of the site keep all their rules
            expect(fs.readFileSync(path.join(dir, 'css', 'app.css'), 'utf8')).toBe('.unused{color:red}');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('cuts Animate.css down to the effects the site names, without their prefixed @keyframes', async () => {
        const { minifyCss } = await load();
        const css = '@-webkit-keyframes flash{to{opacity:1}}@keyframes flash{to{opacity:1}}.flash{animation-name:flash}@-webkit-keyframes jello{to{opacity:1}}@keyframes jello{to{opacity:1}}.jello{animation-name:jello}';
        const dir = site({ 'animate.min.css': css }, '<p data-animate-effect="flash">Hi</p>');
        try {
            minifyCss(dir);
            expect(fs.readFileSync(path.join(dir, 'css', 'animate.min.css'), 'utf8')).toBe('@keyframes flash{to{opacity:1}}.flash{animation-name:flash}');
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    test('reads every stylesheet of the site and makes the largest one a quarter smaller at least', async () => {
        const { minifyCss } = await load();
        const names = fs.readdirSync(path.join(root, 'css')).filter(name => name.endsWith('.css'));
        const dir = site(Object.fromEntries(names.map(name => [name, fs.readFileSync(path.join(root, 'css', name))])));
        try {
            expect(minifyCss(dir).files).toEqual(names.filter(name => ['bootstrap.min.css', 'animate.min.css'].includes(name) || !name.endsWith('.min.css')));
            // The empty site uses no class: only the rules without one stay in Bootstrap
            expect(fs.readFileSync(path.join(dir, 'css', 'bootstrap.min.css'), 'utf8')).not.toContain('.btn-primary');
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
