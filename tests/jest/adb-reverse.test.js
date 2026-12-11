// Unit tests of adb-reverse.js: the adb it runs (from ANDROID_HOME, ANDROID_SDK_ROOT or the default SDK folder), the reverse it asks for on the port of netlify.toml, its exit code, and with --watch the forward given back to each device that connects, adb mocked.
jest.mock('node:child_process', () => ({ spawn: jest.fn(), spawnSync: jest.fn() }));

const { EventEmitter } = require('node:events');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const toml = require('toml');

const root = path.join(__dirname, '..', '..');
const { port } = toml.parse(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8')).dev;
const env = { ...process.env };
const argv = process.argv;
const platform = process.platform;

// Runs adb-reverse.js with these arguments, adb found or not, and returns the exit code it asked for
function run(args = [], { adbExists = true, status = 0 } = {}) {
    process.argv = ['node', 'adb-reverse.js', ...args];
    jest.spyOn(fs, 'existsSync').mockReturnValue(adbExists);
    spawnSync.mockReturnValue({ status });
    // process.exit stops the script: a throw does the same here
    const exit = jest.spyOn(process, 'exit').mockImplementation(code => {
        throw Object.assign(new Error('exit'), { code });
    });
    try {
        jest.isolateModules(() => require(path.join(root, 'adb-reverse.js')));
    } catch (error) {
        if (error.message !== 'exit') throw error;
    }
    return exit.mock.calls.at(-1)[0];
}

// The adb path the script built, from the last spawnSync call
const adbPath = () => spawnSync.mock.calls.at(-1)[0];

afterEach(() => {
    process.env = { ...env };
    process.argv = argv;
    Object.defineProperty(process, 'platform', { value: platform });
    jest.restoreAllMocks();
    jest.useRealTimers();
    spawn.mockReset();
    spawnSync.mockReset();
});

test('forwards the port of netlify.toml from the device, and exits with the code of adb', () => {
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    expect(run([], { status: 0 })).toBe(0);
    expect(spawnSync).toHaveBeenCalledWith(expect.any(String), ['reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'inherit' });
    expect(run([], { status: 3 })).toBe(3);
});

test('stops forwarding with --remove', () => {
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    run(['--remove']);
    expect(spawnSync).toHaveBeenCalledWith(expect.any(String), ['reverse', '--remove', `tcp:${port}`], { stdio: 'inherit' });
});

test('exits with 1 when adb gives no code, as when it is killed', () => {
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    expect(run([], { status: null })).toBe(1);
});

test('takes adb.exe of ANDROID_HOME on Windows, adb elsewhere', () => {
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    Object.defineProperty(process, 'platform', { value: 'win32' });
    run();
    expect(adbPath()).toBe(path.join('sdk', 'home', 'platform-tools', 'adb.exe'));
    Object.defineProperty(process, 'platform', { value: 'linux' });
    run();
    expect(adbPath()).toBe(path.join('sdk', 'home', 'platform-tools', 'adb'));
});

test('falls back on ANDROID_SDK_ROOT, then on the default SDK folder of Android Studio', () => {
    Object.defineProperty(process, 'platform', { value: 'linux' });
    delete process.env.ANDROID_HOME;
    process.env.ANDROID_SDK_ROOT = path.join('sdk', 'root');
    run();
    expect(adbPath()).toBe(path.join('sdk', 'root', 'platform-tools', 'adb'));
    delete process.env.ANDROID_SDK_ROOT;
    process.env.LOCALAPPDATA = path.join('local');
    run();
    expect(adbPath()).toBe(path.join('local', 'Android', 'Sdk', 'platform-tools', 'adb'));
    delete process.env.LOCALAPPDATA;
    run();
    expect(adbPath()).toBe(path.join('Android', 'Sdk', 'platform-tools', 'adb'));
});

test('says where it looked for adb and exits with 1 when adb is missing, without running anything', () => {
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(run([], { adbExists: false })).toBe(1);
    expect(error).toHaveBeenCalledWith(expect.stringContaining(path.join('sdk', 'home', 'platform-tools')));
    expect(spawnSync).not.toHaveBeenCalled();
});

// Starts adb-reverse.js --watch and returns the fake adb track-devices processes it starts, one per (re)start
function watch({ status = 0 } = {}) {
    // The check every 10 s and the restart after 2 s run on fake timers, moved on by each test
    jest.useFakeTimers();
    process.env.ANDROID_HOME = path.join('sdk', 'home');
    process.argv = ['node', 'adb-reverse.js', '--watch'];
    jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    jest.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('--watch must keep running');
    });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    spawnSync.mockReturnValue({ status });
    const trackers = [];
    spawn.mockImplementation(() => {
        const tracker = Object.assign(new EventEmitter(), { stdout: Object.assign(new EventEmitter(), { setEncoding: jest.fn() }) });
        trackers.push(tracker);
        return tracker;
    });
    jest.isolateModules(() => require(path.join(root, 'adb-reverse.js')));
    return trackers;
}

// One message of adb track-devices: the length of its lines in 4 hex digits, then the lines
const list = (...lines) => {
    const body = lines.map(line => `${line}\n`).join('');
    return body.length.toString(16).padStart(4, '0') + body;
};
const reversed = () => spawnSync.mock.calls.filter(([, args]) => args[2] === 'reverse' && args[3] !== '--list').map(([, args]) => args[1]);
// adb reverse --list answers this list for every device, the forward calls answering their own status
const listsAre = (stdout, status = 0) => spawnSync.mockImplementation((_adb, args) => (args[3] === '--list' ? { status, stdout } : { status: 0 }));

test('--watch follows the devices with adb track-devices and forwards the port to each one that is ready', () => {
    const [tracker] = watch();
    expect(spawn).toHaveBeenCalledWith(expect.any(String), ['track-devices'], { stdio: ['ignore', 'pipe', 'inherit'] });
    tracker.stdout.emit('data', list('PHONE\tdevice', 'TABLET\tunauthorized'));
    expect(spawnSync).toHaveBeenCalledWith(expect.any(String), ['-s', 'PHONE', 'reverse', `tcp:${port}`, `tcp:${port}`], { stdio: 'inherit' });
    expect(reversed()).toEqual(['PHONE']);
    expect(console.warn).toHaveBeenCalledWith(`adb reverse tcp:${port} on PHONE`);
});

test('--watch forwards again only to a device that comes back, not to one still connected', () => {
    const [tracker] = watch();
    tracker.stdout.emit('data', list('PHONE\tdevice'));
    tracker.stdout.emit('data', list('PHONE\tdevice', 'TABLET\tdevice'));
    tracker.stdout.emit('data', list('PHONE\toffline', 'TABLET\tdevice'));
    tracker.stdout.emit('data', list('PHONE\tdevice', 'TABLET\tdevice'));
    expect(reversed()).toEqual(['PHONE', 'TABLET', 'PHONE']);
});

test('--watch reads a message split over several chunks, or several messages in one chunk', () => {
    const [tracker] = watch();
    const message = list('PHONE\tdevice');
    tracker.stdout.emit('data', message.slice(0, 2));
    tracker.stdout.emit('data', message.slice(2, 8));
    expect(spawnSync).not.toHaveBeenCalled();
    tracker.stdout.emit('data', message.slice(8) + list() + list('PHONE\tdevice'));
    expect(reversed()).toEqual(['PHONE', 'PHONE']);
});

test('--watch says when the forward fails, and keeps watching', () => {
    const [tracker] = watch({ status: 1 });
    tracker.stdout.emit('data', list('PHONE\tdevice'));
    expect(console.warn).toHaveBeenCalledWith(`adb reverse tcp:${port} failed on PHONE`);
});

test('--watch starts adb track-devices again 2 s after it ends, and forwards to every device again', () => {
    const trackers = watch();
    trackers[0].stdout.emit('data', list('PHONE\tdevice'));
    trackers[0].emit('exit', 1);
    jest.advanceTimersByTime(1999);
    expect(trackers).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(trackers).toHaveLength(2);
    trackers[1].stdout.emit('data', list('PHONE\tdevice'));
    expect(reversed()).toEqual(['PHONE', 'PHONE']);
});

test('--watch reads the lines of adb on Windows, which end in \\r\\n while their length counts \\n alone', () => {
    const [tracker] = watch();
    tracker.stdout.emit('data', '0013PHONE123456\tdevice\r\n');
    tracker.stdout.emit('data', '0000');
    tracker.stdout.emit('data', '0013PHONE123456\tdevice\r\n');
    expect(reversed()).toEqual(['PHONE123456', 'PHONE123456']);
});

test('--watch checks every 10 s that each ready device still has the forward, and gives back one dropped while it stayed connected', () => {
    const [tracker] = watch();
    tracker.stdout.emit('data', list('PHONE\tdevice', 'TABLET\tunauthorized'));
    listsAre(`UsbFfs tcp:${port} tcp:${port}\n`);
    jest.advanceTimersByTime(10000);
    expect(spawnSync).toHaveBeenCalledWith(expect.any(String), ['-s', 'PHONE', 'reverse', '--list'], { encoding: 'utf8' });
    expect(spawnSync.mock.calls.some(([, args]) => args[1] === 'TABLET')).toBe(false);
    expect(reversed()).toEqual(['PHONE']);
    listsAre('');
    jest.advanceTimersByTime(10000);
    expect(reversed()).toEqual(['PHONE', 'PHONE']);
});

test('--watch leaves a device whose list adb can\'t read to track-devices, and checks nothing with no device', () => {
    const [tracker] = watch();
    jest.advanceTimersByTime(10000);
    expect(spawnSync).not.toHaveBeenCalled();
    tracker.stdout.emit('data', list('PHONE\tdevice'));
    listsAre('', 1);
    jest.advanceTimersByTime(10000);
    expect(reversed()).toEqual(['PHONE']);
});
