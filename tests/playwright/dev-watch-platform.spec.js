// netlifyCliPath() and stopTree() of dev-watch.js on each system: where the global netlify-cli lives (the global prefix npm hands over to npm run dev, else next to node.exe on Windows, in <prefix>/lib/node_modules on macOS and Linux), and how netlify dev is stopped on macOS and Linux (SIGTERM, a process already gone ignored); tested without starting anything.
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { netlifyCliPath, stopTree } = require('../../dev-watch');

test('the global prefix npm hands over to npm run dev comes first, as on the GitHub runners where an .npmrc moves it away from node', () => {
    const node = path.join('C:', 'hostedtoolcache', 'node', 'node.exe');
    expect(netlifyCliPath(node, 'win32', path.join('C:', 'npm', 'prefix'))).toBe(path.join('C:', 'npm', 'prefix', 'node_modules', 'netlify-cli', 'bin', 'run.js'));
    expect(netlifyCliPath('/usr/local/bin/node', 'darwin', '/opt/npm')).toBe(path.join('/opt/npm', 'lib', 'node_modules', 'netlify-cli', 'bin', 'run.js'));
});

test('Windows: netlify-cli in the node_modules next to node.exe (nvm-windows)', () => {
    const node = path.join('C:', 'nvm4w', 'nodejs', 'node.exe');
    expect(netlifyCliPath(node, 'win32', '')).toBe(path.join('C:', 'nvm4w', 'nodejs', 'node_modules', 'netlify-cli', 'bin', 'run.js'));
});

for (const platform of ['darwin', 'linux']) {
    test(`${platform}: netlify-cli in <prefix>/lib/node_modules, node being <prefix>/bin/node`, () => {
        const prefix = path.join(path.sep, 'home', 'dev', '.nvm', 'versions', 'node', 'v22.23.4');
        expect(netlifyCliPath(path.join(prefix, 'bin', 'node'), platform, '')).toBe(path.join(prefix, 'lib', 'node_modules', 'netlify-cli', 'bin', 'run.js'));
    });

    test(`${platform}: netlify dev stopped with SIGTERM, a process already gone ignored`, () => {
        const calls = [];
        stopTree(4242, platform, (pid, signal) => calls.push([pid, signal]));
        expect(calls).toEqual([[4242, 'SIGTERM']]);
        expect(() => stopTree(4242, platform, () => { throw Object.assign(new Error('kill ESRCH'), { code: 'ESRCH' }); })).not.toThrow();
    });
}
