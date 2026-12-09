// Unit tests of hide-folders.js on each system, in a temporary folder: attrib on Windows, chflags on macOS, the .hidden file on Linux (skipped in CI and on Netlify), the system tools mocked.
jest.mock('node:child_process', () => ({ execFileSync: jest.fn() }));

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { hideFolders } = require('../../hide-folders');

const env = { ...process.env };
const platform = process.platform;
let root;

// Runs hideFolders on this system, in a temporary folder holding these folders
function run(system, folders = ['.eleventy', 'node_modules', 'reports']) {
    for (const folder of folders) fs.mkdirSync(path.join(root, folder));
    Object.defineProperty(process, 'platform', { value: system });
    hideFolders(root);
}

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'hide-folders-'));
    delete process.env.CI;
    delete process.env.NETLIFY;
});

afterEach(() => {
    Object.defineProperty(process, 'platform', { value: platform });
    process.env = { ...env };
    execFileSync.mockReset();
    fs.rmSync(root, { recursive: true, force: true });
});

test('Windows: attrib +h on every generated folder that exists, a dot folder included', () => {
    run('win32');
    const calls = execFileSync.mock.calls;
    expect(calls.map(([, args]) => args)).toEqual(['.eleventy', 'node_modules', 'reports'].map(folder => ['+h', path.join(root, folder)]));
    expect(path.basename(calls[0][0]).toLowerCase()).toBe('attrib.exe');
});

test('Windows: a folder missing is left out', () => {
    run('win32', ['reports']);
    expect(execFileSync.mock.calls.map(([, args]) => args)).toEqual([['+h', path.join(root, 'reports')]]);
});

test('macOS: chflags hidden by its full path on the folders without a dot, which Finder already hides', () => {
    run('darwin');
    expect(execFileSync.mock.calls).toEqual(['node_modules', 'reports'].map(folder => ['/usr/bin/chflags', ['hidden', path.join(root, folder)]]));
});

test('Linux: the folders without a dot listed in .hidden, no tool run', () => {
    run('linux');
    expect(fs.readFileSync(path.join(root, '.hidden'), 'utf8')).toBe('node_modules\nreports\n');
    expect(execFileSync).not.toHaveBeenCalled();
});

test('Linux: .hidden keeps its other lines and is not written again when nothing is new', () => {
    fs.writeFileSync(path.join(root, '.hidden'), 'notes\nreports\n');
    run('linux');
    expect(fs.readFileSync(path.join(root, '.hidden'), 'utf8')).toBe('notes\nreports\nnode_modules\n');
    const written = fs.statSync(path.join(root, '.hidden')).mtimeMs;
    hideFolders(root);
    expect(fs.statSync(path.join(root, '.hidden')).mtimeMs).toBe(written);
});

test.each(['CI', 'NETLIFY'])('Linux: nothing written when %s is set, where nobody browses the folder', (name) => {
    process.env[name] = 'true';
    run('linux');
    expect(fs.existsSync(path.join(root, '.hidden'))).toBe(false);
});

test('another system: nothing done', () => {
    run('freebsd');
    expect(execFileSync).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(root, '.hidden'))).toBe(false);
});
