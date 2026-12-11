// npm run adb:reverse [-- --remove | --watch]: forwards the port of [dev] in netlify.toml from the Android device to this PC, so the app of capacitor.config.js reaches the local site of npm run dev; --remove stops it (npm run adb:unreverse), --watch keeps running and forwards it again to each device each time it connects (npm run dev:watch -- --adb).
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const toml = require('toml');

const { port } = toml.parse(fs.readFileSync(path.join(__dirname, 'netlify.toml'), 'utf8')).dev;
// adb of the Android SDK by its absolute path (ANDROID_HOME, else the default SDK folder of Android Studio), not looked up through PATH
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? path.join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk');
const adb = path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');

if (!fs.existsSync(adb)) {
    console.error(`adb not found at ${adb}: install the Android SDK platform tools, or set ANDROID_HOME to the SDK folder.`);
    process.exit(1);
}
const forward = ['reverse', `tcp:${port}`, `tcp:${port}`];

// The device lists adb track-devices writes, each a length in 4 hex digits then one "serial<TAB>state" line per device: returns the serials ready to use (state "device") of each complete list, and the start of a list not fully received yet
function readDeviceLists(text) {
    const lists = [];
    // adb on Windows writes its stdout in text mode, each \n as \r\n, while the length counts the \n alone
    let rest = text.replaceAll('\r', '');
    while (rest.length >= 4 && rest.length >= 4 + Number.parseInt(rest.slice(0, 4), 16)) {
        const length = Number.parseInt(rest.slice(0, 4), 16);
        lists.push(rest.slice(4, 4 + length).split('\n').map(line => line.split('\t')).filter(([, state]) => state === 'device').map(([serial]) => serial));
        rest = rest.slice(4 + length);
    }
    return { lists, rest };
}

// The devices ready to use (state "device") as adb track-devices last listed them
let ready = new Set();

function forwardTo(serial) {
    const { status } = spawnSync(adb, ['-s', serial, ...forward], { stdio: 'inherit' });
    console.warn(status === 0 ? `adb reverse tcp:${port} on ${serial}` : `adb reverse tcp:${port} failed on ${serial}`);
}

// A forward is lost each time a device connects again (cable, sleep, USB mode): each device that becomes ready gets it back; when adb track-devices ends (adb server killed or restarted), it starts again 2 s later and forwards to every device again
function watchDevices() {
    ready = new Set();
    let pending = '';
    const tracker = spawn(adb, ['track-devices'], { stdio: ['ignore', 'pipe', 'inherit'] });
    tracker.stdout.setEncoding('utf8');
    tracker.stdout.on('data', chunk => {
        const { lists, rest } = readDeviceLists(pending + chunk);
        pending = rest;
        for (const serials of lists) {
            for (const serial of serials.filter(item => !ready.has(item))) forwardTo(serial);
            ready = new Set(serials);
        }
    });
    tracker.on('exit', () => setTimeout(watchDevices, 2000));
}

// A forward can also go while the device stays connected, so track-devices says nothing (npx cap run reinstalling the app): every 10 s, each ready device whose list lacks it gets it back; a device whose list can't be read (just gone) is left to track-devices
function checkForwards() {
    for (const serial of ready) {
        const { status, stdout } = spawnSync(adb, ['-s', serial, 'reverse', '--list'], { encoding: 'utf8' });
        if (status === 0 && !stdout.includes(`tcp:${port} tcp:${port}`)) forwardTo(serial);
    }
}

if (process.argv.includes('--watch')) {
    watchDevices();
    setInterval(checkForwards, 10000);
} else {
    const args = process.argv.includes('--remove') ? ['reverse', '--remove', `tcp:${port}`] : forward;
    process.exit(spawnSync(adb, args, { stdio: 'inherit' }).status ?? 1);
}
