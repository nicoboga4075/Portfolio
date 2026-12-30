// Unit tests of android-version.js: the versionCode of a version, the build.gradle it rewrites, the pictures of the notifications it copies, the permission of exact alarms it drops, and the hook run by npx cap sync on the project of capacitor.config.js, in a temporary folder.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const gradle = 'android {\n    defaultConfig {\n        versionCode 1\n        versionName "1.0"\n    }\n}\n';
const manifest = '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n';
const env = { ...process.env };
let dir;

// A project folder <dir>/<project>/app/build.gradle with this content
function project(name, content = gradle) {
    fs.mkdirSync(path.join(dir, name, 'app', 'src', 'main', 'res', 'drawable'), { recursive: true });
    fs.writeFileSync(path.join(dir, name, 'app', 'build.gradle'), content);
    fs.writeFileSync(path.join(dir, name, 'app', 'src', 'main', 'AndroidManifest.xml'), manifest);
}
const read = name => fs.readFileSync(path.join(dir, name, 'app', 'build.gradle'), 'utf8');

// Loads android-version.js with these environment variables, as the hook runs it, and returns its exports and the exit code it asked for (undefined when it ended normally)
function load(vars) {
    process.env = { ...env, ...vars };
    const exit = jest.spyOn(process, 'exit').mockImplementation(code => {
        throw Object.assign(new Error('exit'), { code });
    });
    let helpers;
    try {
        jest.isolateModules(() => {
            helpers = require(path.join(root, 'android-version.js'));
        });
    } catch (error) {
        if (error.message !== 'exit') throw error;
    }
    return { ...helpers, code: exit.mock.calls.at(-1)?.[0] };
}

// The helpers alone: another platform, so the hook does nothing
const helpers = () => load({ CAPACITOR_PLATFORM_NAME: 'ios' });

beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'android-version-'));
    delete env.CAPACITOR_ROOT_DIR;
    delete env.CAPACITOR_CONFIG;
    delete env.CAPACITOR_PLATFORM_NAME;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    process.env = { ...env };
    fs.rmSync(dir, { recursive: true, force: true });
    jest.restoreAllMocks();
});

test('versionCode grows with the version, major * 10000 + minor * 100 + patch', () => {
    const { versionCode } = helpers();
    expect(versionCode('2.1.0')).toBe(20100);
    expect(versionCode('2.1.1')).toBeGreaterThan(versionCode('2.1.0'));
    expect(versionCode('3.0.0-beta.1')).toBe(30000);
    expect(() => versionCode('2.1')).toThrow('is not major.minor.patch');
    expect(() => versionCode('2.100.0')).toThrow('under 100');
    expect(() => versionCode('2.1.100')).toThrow('under 100');
});

test('withVersion writes the versionCode and versionName, and stops on a build.gradle without them', () => {
    const { withVersion } = helpers();
    expect(withVersion(gradle, '2.1.0')).toContain('versionCode 20100\n        versionName "2.1.0"');
    expect(() => withVersion('android {}', '2.1.0')).toThrow('not found in build.gradle');
    expect(() => withVersion('versionCode 1', '2.1.0')).toThrow('not found in build.gradle');
});

test('syncVersion rewrites build.gradle only when the version changed', () => {
    const { syncVersion } = helpers();
    project('android/dev');
    syncVersion(dir, 'android/dev', '2.1.0');
    expect(read('android/dev')).toContain('versionName "2.1.0"');
    expect(console.warn).toHaveBeenCalledWith('android/dev: version 2.1.0 (20100)');
    const write = jest.spyOn(fs, 'writeFileSync');
    syncVersion(dir, 'android/dev', '2.1.0');
    expect(write).not.toHaveBeenCalled();
});

test('the hook gives the project Capacitor synced (android.path of its config) the version of package.json', () => {
    project('android/prod');
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '2.1.0' }));
    expect(load({ CAPACITOR_ROOT_DIR: dir, CAPACITOR_PLATFORM_NAME: 'android', CAPACITOR_CONFIG: JSON.stringify({ android: { path: 'android/prod' } }) }).code).toBeUndefined();
    expect(read('android/prod')).toContain('versionCode 20100');
    // With the pictures of the notifications, under the names capacitor.config.js and js/word-of-day.js give them
    const { smallIcon } = require(path.join(root, 'capacitor.config.js')).plugins.LocalNotifications;
    const [, largeIcon] = /largeIcon: '(\w+)'/.exec(fs.readFileSync(path.join(root, 'js', 'word-of-day.js'), 'utf8'));
    const drawables = path.join(dir, 'android/prod', 'app', 'src', 'main', 'res', 'drawable');
    for (const [name, source] of [[`${smallIcon}.xml`, 'notification-icon.xml'], [`${largeIcon}.png`, 'notification-avatar.png']]) {
        expect(fs.readFileSync(path.join(drawables, name)).equals(fs.readFileSync(path.join(root, 'assets', source)))).toBe(true);
    }
});

test('syncManifest drops the permission of exact alarms the plugin adds, once', () => {
    const { syncManifest } = helpers();
    project('android/dev');
    syncManifest(dir, 'android/dev');
    syncManifest(dir, 'android/dev');
    const written = fs.readFileSync(path.join(dir, 'android/dev', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
    expect(written.match(/SCHEDULE_EXACT_ALARM" tools:node="remove"/g)).toHaveLength(1);
    expect(written).toContain('android.permission.INTERNET');
    expect(written.endsWith('</manifest>\n')).toBe(true);
});

test('the hook falls back on the android folder of a config without android.path', () => {
    project('android');
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '2.1.0' }));
    load({ CAPACITOR_ROOT_DIR: dir, CAPACITOR_CONFIG: '{}' });
    expect(read('android')).toContain('versionName "2.1.0"');
});

test('run by hand, out of Capacitor, it reads capacitor.config.js and package.json of the repository', () => {
    const file = path.join(root, 'android', 'dev', 'app', 'build.gradle');
    const manifestFile = path.join(root, 'android', 'dev', 'app', 'src', 'main', 'AndroidManifest.xml');
    const realRead = fs.readFileSync;
    jest.spyOn(fs, 'readFileSync').mockImplementation((name, ...rest) => ({ [file]: gradle, [manifestFile]: manifest }[String(name)] ?? realRead(name, ...rest)));
    const write = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
    expect(load({ APP_SITE: '' }).code).toBeUndefined();
    const { version } = require(path.join(root, 'package.json'));
    expect(write).toHaveBeenCalledWith(file, expect.stringContaining(`versionName "${version}"`));
});

test('the hook skips another platform, and exits with 1 on a missing project', () => {
    project('android');
    expect(load({ CAPACITOR_ROOT_DIR: dir, CAPACITOR_PLATFORM_NAME: 'ios', CAPACITOR_CONFIG: '{}' }).code).toBeUndefined();
    expect(read('android')).toBe(gradle);
    expect(load({ CAPACITOR_ROOT_DIR: dir, CAPACITOR_PLATFORM_NAME: 'android', CAPACITOR_CONFIG: JSON.stringify({ android: { path: 'missing' } }) }).code).toBe(1);
    expect(console.error).toHaveBeenCalled();
});
