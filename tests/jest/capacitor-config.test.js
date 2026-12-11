// Unit tests of capacitor.config.js: the two apps (the dev app of the local site and the prod app, each with its id, name and Android project), and the site its web view loads as APP_SITE says (the local site by default, Netlify, its latest deploy of main read through netlify-cli, the Azure copy, its staging environment, any https address), plain http allowed for the local site only; netlify-cli mocked.
jest.mock('node:child_process', () => ({ spawnSync: jest.fn() }));

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const toml = require('toml');
const pkg = require('../../package.json');

const root = path.join(__dirname, '..', '..');
const { port } = toml.parse(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8')).dev;
const env = { ...process.env };

// The config as Capacitor reads it, built with this APP_SITE (none when undefined)
function configWith(site) {
    if (site === undefined) delete process.env.APP_SITE;
    else process.env.APP_SITE = site;
    let config;
    jest.isolateModules(() => {
        config = require(path.join(root, 'capacitor.config.js'));
    });
    return config;
}

afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
    spawnSync.mockReset();
});

const appId = `com.${new URL(pkg.homepage).hostname.split('.')[0]}.app`;

test('the local site makes the dev app, <appId>.dev named "<name> Dev" in android/dev, so it sits beside the prod app', () => {
    const config = configWith();
    expect(config.appId).toBe(`${appId}.dev`);
    expect(config.appName).toBe(`${pkg.name} Dev`);
    expect(config.android).toEqual({ path: 'android/dev' });
    expect(config.webDir).toBe('assets/www');
});

test('every other site makes the prod app, <appId> named after package.json in android/prod', () => {
    for (const site of ['netlify', 'azure', 'azure-staging', 'https://portfolio-abc.netlify.live']) {
        const config = configWith(site);
        expect(config.appId).toBe(appId);
        expect(config.appName).toBe(pkg.name);
        expect(config.android).toEqual({ path: 'android/prod' });
    }
});

test('loads the local site of npm run dev by default, over plain http', () => {
    expect(configWith().server).toEqual({ url: `http://localhost:${port}`, cleartext: true });
    expect(configWith('').server).toEqual({ url: `http://localhost:${port}`, cleartext: true });
    expect(configWith('local').server).toEqual({ url: `http://localhost:${port}`, cleartext: true });
});

test('loads the production site, the Azure copy or its staging environment, over https only', () => {
    const azure = new URL(pkg.config.azure.url);
    expect(configWith('netlify').server).toEqual({ url: pkg.homepage });
    expect(configWith('azure').server).toEqual({ url: azure.origin });
    const [host, ...rest] = azure.hostname.split('.');
    expect(configWith('azure-staging').server).toEqual({ url: `https://${[`${host}-staging`, ...rest].join('.')}` });
});

test('loads any https address with no path, such as the tunnel of npm run dev:live or the permalink of a Netlify deploy', () => {
    expect(configWith('https://portfolio-abc.netlify.live').server).toEqual({ url: 'https://portfolio-abc.netlify.live' });
    expect(configWith('https://64ab12--nicoboga.netlify.app').server).toEqual({ url: 'https://64ab12--nicoboga.netlify.app' });
});

test('stops on any other value, plain http and paths included, naming the accepted ones', () => {
    for (const site of ['prod', 'http://192.168.1.10:8888', 'https://nicoboga.netlify.app/en', 'toString']) {
        expect(() => configWith(site)).toThrow(`APP_SITE=${site}: use local, netlify, azure, azure-staging, netlify-staging or an https address with no path`);
    }
});

// The deploys netlify api listSiteDeploys answers, newest first, for the site of .netlify/state.json
const read = fs.readFileSync;
function deploysAre(deploys, { status = 0, stderr = '' } = {}) {
    jest.restoreAllMocks();
    jest.spyOn(fs, 'readFileSync').mockImplementation((file, ...rest) => (String(file).endsWith('state.json') ? JSON.stringify({ siteId: 'site-1' }) : read(file, ...rest)));
    spawnSync.mockReturnValue({ status, stdout: JSON.stringify(deploys), stderr });
}

test('netlify-staging loads the latest ready deploy of main by its own address, published or held back by a lock', () => {
    deploysAre([
        { id: 'building', state: 'building', context: 'production', branch: 'main', name: 'nicoboga' },
        { id: 'preview', state: 'ready', context: 'deploy-preview', branch: 'pull/1', name: 'nicoboga' },
        { id: 'abc123', state: 'ready', context: 'production', branch: 'main', name: 'nicoboga' },
        { id: 'older', state: 'ready', context: 'production', branch: 'main', name: 'nicoboga' }
    ]);
    expect(configWith('netlify-staging').server).toEqual({ url: 'https://abc123--nicoboga.netlify.app' });
    const [node, args] = spawnSync.mock.calls[0];
    expect(node).toBe(process.execPath);
    expect(args.slice(1)).toEqual(['api', 'listSiteDeploys', '--data', JSON.stringify({ site_id: 'site-1', per_page: 20 })]);
});

test('netlify-staging stops when no deploy of main is ready, or when netlify-cli fails', () => {
    deploysAre([{ id: 'x', state: 'error', context: 'production', branch: 'main', name: 'nicoboga' }]);
    expect(() => configWith('netlify-staging')).toThrow('APP_SITE=netlify-staging: no deploy of main is ready among the last 20');
    deploysAre([], { status: 1, stderr: 'Not logged in' });
    expect(() => configWith('netlify-staging')).toThrow('APP_SITE=netlify-staging: netlify api listSiteDeploys failed: Not logged in');
    spawnSync.mockReturnValue({ status: null, error: new Error('spawn ENOENT'), stderr: '' });
    expect(() => configWith('netlify-staging')).toThrow('netlify api listSiteDeploys failed: spawn ENOENT');
});
