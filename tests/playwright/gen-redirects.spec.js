// gen-redirects.js, which writes _redirects from config of package.json: run without a browser in a temporary folder, on the real routes with made-up project cards, then on the real cards.
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const dirs = [];

// The _redirects gen-redirects.js writes next to a package.json with these routes, project cards with these explore targets and a js/ folder with these files, as its lines.
function generate(routes, { explore = [], jsFiles = [] } = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-redirects-'));
    dirs.push(dir);
    for (const folder of ['js/modules', '_data', 'projects']) fs.mkdirSync(path.join(dir, folder), { recursive: true });
    for (const file of jsFiles) fs.writeFileSync(path.join(dir, 'js', file), '');
    fs.copyFileSync(path.join(root, 'gen-redirects.js'), path.join(dir, 'gen-redirects.js'));
    fs.copyFileSync(path.join(root, 'projects', 'resolve-projects.js'), path.join(dir, 'projects', 'resolve-projects.js'));
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ config: routes }));
    fs.writeFileSync(path.join(dir, '_data', 'projects.json'), JSON.stringify({ cards: explore.map(target => ({ explore: target })) }));
    execFileSync(process.execPath, [path.join(dir, 'gen-redirects.js')], { stdio: 'pipe' });
    return fs.readFileSync(path.join(dir, '_redirects'), 'utf8').split('\n');
}

// The routes of package.json, their languages and their sections (the appRoutes except the home and the 404 page)
const { config: routes } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const langs = Object.keys(routes.locales);
const sections = Object.keys(routes.appRoutes).filter(name => !['index', 'error404'].includes(name));
// A project with its own page, one opening an article, one an address: only the first gets its pretty URL
const explore = ['demo', 'blog#mcs', 'https://example.com'];

test.describe('gen-redirects', () => {
    test.afterAll(() => {
        for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
    });

    test('sends / to the default language', () => {
        expect(generate(routes, { explore })).toContain(`/ /${routes.defaultLang} 301!`);
    });

    test('rewrites the pretty urls of every language, section and project', () => {
        const lines = generate(routes, { explore });
        for (const lang of langs) {
            expect(lines).toContain(`/${lang} /index_${lang}.html 200`);
            for (const section of sections) expect(lines).toContain(`/${lang}/${section} /${section}_${lang}.html 200`);
            expect(lines).toContain(`/${lang}/demo /projects/demo_${lang}.html 200`);
        }
        expect(lines.filter(line => line.endsWith(' 200') && !line.startsWith('#') && !line.startsWith('/docs/public/'))).toHaveLength(langs.length * (sections.length + 2));
    });

    test('hides the source pages of the home and of each section', () => {
        const lines = generate(routes, { explore });
        for (const name of ['index', ...sections]) expect(lines).toContain(`/${name}_* /404.html 404!`);
    });

    test('sends the old address of a CV to its page, before the rule of /docs/public', () => {
        const lines = generate({ ...routes, cvLinks: { en: { href: 'https://cv.example/en', updated: '2026-12-11' } } }, { explore });
        const redirect = '/docs/public/CV_en.pdf https://cv.example/en 301!';
        expect(lines).toContain(redirect);
        expect(lines.indexOf(redirect)).toBeLessThan(lines.indexOf('/docs/public/* /docs/public/:splat 200'));
        expect(lines.some(line => line.startsWith('/docs/public/CV_fr.pdf'))).toBe(false);
    });

    test('sends the old address of each picture and video once in docs/public to its file, before the rule of /docs/public', () => {
        const lines = generate(routes, { explore });
        const moved = lines.filter(line => /^\/docs\/public\/\S+\.(png|mp4) /.test(line));
        expect(moved).toHaveLength(22);
        for (const line of moved) {
            const [from, to, status] = line.split(' ');
            expect(status).toBe('301!');
            expect(path.basename(to)).toBe(path.basename(from));
            expect(fs.existsSync(path.join(root, to)), to).toBe(true);
            expect(lines.indexOf(line)).toBeLessThan(lines.indexOf('/docs/public/* /docs/public/:splat 200'));
        }
    });

    test('keeps /docs/public reachable before /docs is blocked', () => {
        const lines = generate(routes, { explore });
        expect(lines.indexOf('/docs/public/* /docs/public/:splat 200')).toBeLessThan(lines.indexOf('/docs/* /404.html 404!'));
    });

    test('hides the sources of the Android app icon', () => {
        expect(generate(routes, { explore })).toContain('/assets/* /404.html 404!');
    });

    test('blocks the dev scripts at the deploy root', () => {
        const lines = generate(routes, { explore });
        for (const script of ['gen-redirects.js', 'uglify-code.js', 'minify-css.mjs', 'dev-watch.js', 'update-version.js']) {
            expect(lines).toContain(`/${script} /404.html 404!`);
        }
    });

    test('blocks each Jest test of js/, and only them', () => {
        const lines = generate(routes, { explore, jsFiles: ['app.js', 'app.test.js', 'analytics.test.js', 'modules/book.js', 'modules/book.test.js'] });
        expect(lines).toContain('/js/analytics.test.js /404.html 404!');
        expect(lines).toContain('/js/app.test.js /404.html 404!');
        expect(lines).toContain('/js/modules/book.test.js /404.html 404!');
        expect(lines).not.toContain('/js/app.js /404.html 404!');
        expect(lines).not.toContain('/js/modules/book.js /404.html 404!');
    });

    test('blocks every tracked file and folder of the deploy root that is not meant for visitors', () => {
        // Production publishes the repository root: what visitors may load, the rest must have its 404 rule (Netlify serves no dotfile, so those are left out)
        const PUBLIC = new Set(['css', 'js', 'fonts', 'images', 'videos', 'docs', 'robots.txt', 'site.webmanifest', 'service-worker.js', 'favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png', 'android-chrome-192x192.png', 'android-chrome-512x512.png']);
        const committed = fs.readFileSync(path.join(root, '_redirects'), 'utf8').split(/\r?\n/);
        const blocked = committed.filter(line => line.endsWith(' 404!')).map(line => line.split(' ')[0].slice(1));
        const isBlocked = name => blocked.some(rule => (rule.endsWith('*') ? `${name}/`.startsWith(rule.slice(0, -1)) || name.startsWith(rule.slice(0, -1)) : rule === name));
        const tracked = new Set(execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean).map(file => file.split('/')[0]));
        // The Google Search Console check page stays public
        const exposed = [...tracked].filter(name => !name.startsWith('.') && !PUBLIC.has(name) && !/^google[\da-f]+\.html$/.test(name) && !isBlocked(name));
        expect(exposed).toEqual([]);
    });

    test('ends with a single newline', () => {
        const lines = generate(routes, { explore });
        expect(lines.at(-1)).toBe('');
        expect(lines.at(-2)).not.toBe('');
    });

    test('matches the committed _redirects for the real project cards', () => {
        const committed = fs.readFileSync(path.join(root, '_redirects'), 'utf8').replaceAll('\r\n', '\n');
        const jsFiles = fs.readdirSync(path.join(root, 'js'), { recursive: true }).filter(file => file.endsWith('.js'));
        const cards = require(path.join(root, '_data', 'projects.json')).cards;
        expect(generate(routes, { explore: cards.map(card => card.explore), jsFiles }).join('\n')).toBe(committed);
    });
});
