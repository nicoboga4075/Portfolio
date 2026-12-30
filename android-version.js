// The capacitor:sync:after hook of package.json, run by npx cap sync and npx cap run android after each sync: gives the Android project of capacitor.config.js (android/dev or android/prod) the version of package.json, which npx cap add android leaves at 1.0, the pictures of its notifications and the permission it gives up, since android/ is not committed
const fs = require('node:fs');
const path = require('node:path');

// versionName is the version of package.json (2.1.0), versionCode the integer Android compares to allow an update, which must grow with it: major * 10000 + minor * 100 + patch (20100), each part under 100
function versionCode(version) {
    const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
    if (!match) {
        throw new Error(`Version ${version} of package.json is not major.minor.patch`);
    }
    const [major, minor, patch] = match.slice(1).map(Number);
    if (minor > 99 || patch > 99) {
        throw new Error(`Version ${version} of package.json: minor and patch must stay under 100 for the versionCode`);
    }
    return major * 10000 + minor * 100 + patch;
}

// The build.gradle of the app with this versionCode and versionName, an error when Capacitor's template no longer holds them
function withVersion(gradle, version) {
    if (!/versionCode \d+/.test(gradle) || !/versionName "[^"]*"/.test(gradle)) {
        throw new Error('versionCode or versionName not found in build.gradle');
    }
    return gradle.replace(/versionCode \d+/, `versionCode ${versionCode(version)}`).replace(/versionName "[^"]*"/, `versionName "${version}"`);
}

// Writes the version into <root>/<project>/app/build.gradle when it differs, and says so
function syncVersion(root, project, version) {
    const file = path.join(root, project, 'app', 'build.gradle');
    const gradle = fs.readFileSync(file, 'utf8');
    const updated = withVersion(gradle, version);
    if (updated !== gradle) {
        fs.writeFileSync(file, updated);
        console.warn(`${project}: version ${version} (${versionCode(version)})`);
    }
}

// The pictures of the notifications in assets/ and their names in the app: the small icon (smallIcon of capacitor.config.js) and the avatar at its right (largeIcon of js/word-of-day.js)
const NOTIFICATION_PICTURES = { 'notification-icon.xml': 'ic_stat_portfolio.xml', 'notification-avatar.png': 'notification_avatar.png' };

// Copies them into the drawables of <root>/<project>
function syncNotificationPictures(root, project) {
    for (const [source, name] of Object.entries(NOTIFICATION_PICTURES)) {
        fs.writeFileSync(path.join(root, project, 'app', 'src', 'main', 'res', 'drawable', name), fs.readFileSync(path.join(__dirname, 'assets', source)));
    }
}

// Drops the permission of exact alarms that the Local Notifications plugin adds: the word of the day only sets inexact ones (js/word-of-day.js), and Google Play looks at each permission asked for
const NO_EXACT_ALARM = '    <uses-permission xmlns:tools="http://schemas.android.com/tools" android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />\n';

// Adds that line to the manifest of <root>/<project>, once
function syncManifest(root, project) {
    const file = path.join(root, project, 'app', 'src', 'main', 'AndroidManifest.xml');
    const manifest = fs.readFileSync(file, 'utf8');
    if (!manifest.includes('SCHEDULE_EXACT_ALARM')) {
        fs.writeFileSync(file, manifest.replace('</manifest>', `${NO_EXACT_ALARM}</manifest>`));
    }
}

// Run as the hook (or by hand, node android-version.js, out of Capacitor: capacitor.config.js and package.json of this folder), for Android only
if ((process.env.CAPACITOR_PLATFORM_NAME ?? 'android') === 'android') {
    const root = process.env.CAPACITOR_ROOT_DIR ?? __dirname;
    // The config Capacitor read, APP_SITE included, hence the project of the app it syncs
    const config = process.env.CAPACITOR_CONFIG ? JSON.parse(process.env.CAPACITOR_CONFIG) : require('./capacitor.config.js');
    try {
        const project = config.android?.path ?? 'android';
        syncVersion(root, project, require(path.join(root, 'package.json')).version);
        syncNotificationPictures(root, project);
        syncManifest(root, project);
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}

module.exports = { versionCode, withVersion, syncVersion, syncNotificationPictures, syncManifest };
