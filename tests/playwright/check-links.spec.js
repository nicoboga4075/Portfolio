// .claude/skills/check-links/check-links.mjs: run without a browser in a temporary folder, on a data file of made-up links, with a fetch answering from a preload file and a list of links checked by hand.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..', '..');
const dirs = [];
const day = offset => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

// The output of the script for these links, each host answering its list of statuses in turn (the last one again once the list runs out), with these links checked by hand; the calls of each link are counted
function run(answers, checkedByHand, args = []) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-links-'));
    dirs.push(dir);
    const skill = path.join(dir, '.claude', 'skills', 'check-links');
    fs.mkdirSync(skill, { recursive: true });
    for (const folder of ['_includes', 'articles', 'projects', '_data']) fs.mkdirSync(path.join(dir, folder));
    fs.copyFileSync(path.join(root, '.claude', 'skills', 'check-links', 'check-links.mjs'), path.join(skill, 'check-links.mjs'));
    if (checkedByHand) fs.writeFileSync(path.join(skill, 'checked-by-hand.json'), JSON.stringify(checkedByHand));
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ homepage: 'https://site.test' }));
    fs.writeFileSync(path.join(dir, '_data', 'links.json'), JSON.stringify(Object.fromEntries(Object.keys(answers).map((url, i) => [`link${i}`, url]))));
    fs.writeFileSync(path.join(dir, 'preload.mjs'), `import fs from 'node:fs';
const answers = ${JSON.stringify(answers)};
const calls = {};
globalThis.fetch = async url => {
    calls[url] = (calls[url] ?? 0) + 1;
    fs.writeFileSync(${JSON.stringify(path.join(dir, 'calls.json'))}, JSON.stringify(calls));
    const list = answers[url];
    const { status, retryAfter } = list[Math.min(calls[url], list.length) - 1];
    return { status, url, headers: { get: name => (name === 'content-type' ? 'text/html' : retryAfter ?? null) }, text: async () => '<title>A page</title>' };
};
`);
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(path.join(dir, 'preload.mjs')).href, path.join(skill, 'check-links.mjs'), ...args], { cwd: dir, encoding: 'utf8' });
    const calls = fs.existsSync(path.join(dir, 'calls.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'calls.json'), 'utf8')) : {};
    return { code: result.status, out: result.stdout + result.stderr, calls };
}

test.describe('check-links', () => {
    test.afterAll(() => {
        for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
    });

    test('tries a 429 again once, after its Retry-After, and counts it alive when it answers then', () => {
        const { code, out, calls } = run({ 'https://busy.test/page': [{ status: 429, retryAfter: '0' }, { status: 200 }] });
        expect(code).toBe(0);
        expect(calls['https://busy.test/page']).toBe(2);
        expect(out).toContain('1 answer 200 with no 404 in their page, 0 checked by hand lately, 0 to check by hand.');
    });

    test('lists a link still at 429 after its retry as one to check by hand, and tries any other status once', () => {
        const { code, out, calls } = run({ 'https://busy.test/page': [{ status: 429, retryAfter: 'not a delay' }], 'https://guarded.test/page': [{ status: 403 }] }, undefined, ['--timeout=5000']);
        expect(code).toBe(0);
        expect(calls).toEqual({ 'https://busy.test/page': 2, 'https://guarded.test/page': 1 });
        expect(out).toContain('2 link(s) blocked by an anti-bot:');
        expect(out).toContain('? https://busy.test/page\n      429 (anti-bot, check it in a browser)');
    });

    test('counts a blocked link opened in a browser lately as checked, with the date of that check', () => {
        const { code, out } = run({ 'https://guarded.test/page': [{ status: 999 }] }, { 'https://guarded.test/page': day(-10) });
        expect(code).toBe(0);
        expect(out).toContain(`✓ https://guarded.test/page\n      999, opened in a browser on ${day(-10)}`);
        expect(out).not.toContain('blocked by an anti-bot:\n');
        expect(out).toContain('0 answer 200 with no 404 in their page, 1 checked by hand lately, 0 to check by hand.');
    });

    test('lists again a blocked link checked by hand too long ago, on a date in the future or on something else than a date', () => {
        const links = ['https://old.test/page', 'https://future.test/page', 'https://typo.test/page', 'https://never.test/page'];
        const { out } = run(Object.fromEntries(links.map(url => [url, [{ status: 403 }]])), { [links[0]]: day(-91), [links[1]]: day(2), [links[2]]: 'yesterday' });
        for (const url of links) expect(out).toContain(`? ${url}\n      403 (anti-bot, check it in a browser)`);
        expect(out).toContain('0 checked by hand lately, 4 to check by hand.');
    });

    test('ignores a check by hand of a link that answers, and names those no longer on the site, unless --only leaves links out', () => {
        const answers = { 'https://fine.test/page': [{ status: 200 }] };
        const checked = { 'https://fine.test/page': day(0), 'https://gone.test/page': day(0) };
        const { code, out } = run(answers, checked);
        expect(code).toBe(0);
        expect(out).toContain('1 link(s) of checked-by-hand.json no longer on the site (remove them):\n  - https://gone.test/page');
        expect(out).toContain('1 answer 200 with no 404 in their page, 0 checked by hand lately');
        expect(run(answers, checked, ['--only=fine']).out).not.toContain('no longer on the site');
    });

    test('works without a list of links checked by hand', () => {
        const { code, out } = run({ 'https://guarded.test/page': [{ status: 403 }] });
        expect(code).toBe(0);
        expect(out).toContain('1 to check by hand.');
    });
});
