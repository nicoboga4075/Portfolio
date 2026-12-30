// Capacitor config of the Android app: the web view loads the local site of npm run dev, on the port of [dev] in netlify.toml (adb reverse forwards it from the device), or the site APP_SITE names when the app is built.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const toml = require('toml');
const pkg = require('./package.json');

const { port } = toml.parse(fs.readFileSync(path.join(__dirname, 'netlify.toml'), 'utf8')).dev;

// The permalink (https://<deploy id>--<site>.netlify.app) of the latest deploy of main Netlify built, published or not: in staging, the one the locked published deploy holds back. Read through the netlify-cli of npm run dev, logged in and linked (.netlify/state.json)
function netlifyStagingUrl() {
    const { siteId } = JSON.parse(fs.readFileSync(path.join(__dirname, '.netlify', 'state.json'), 'utf8'));
    const { netlifyCliPath } = require('./dev-watch');
    const run = spawnSync(process.execPath, [netlifyCliPath(), 'api', 'listSiteDeploys', '--data', JSON.stringify({ site_id: siteId, per_page: 20 })], { cwd: __dirname, encoding: 'utf8', timeout: 120000 });
    if (run.status !== 0) throw new Error(`APP_SITE=netlify-staging: netlify api listSiteDeploys failed: ${run.stderr || run.error?.message}`);
    const deploy = JSON.parse(run.stdout).find(item => item.state === 'ready' && item.context === 'production' && item.branch === 'main');
    if (!deploy) throw new Error('APP_SITE=netlify-staging: no deploy of main is ready among the last 20');
    // Its own address, which stays on that deploy, rather than deploy_ssl_url (https://main--<site>.netlify.app), which follows the branch
    return `https://${deploy.id}--${deploy.name}.netlify.app`;
}

// The site the app loads, from APP_SITE when it is synced and built (APP_SITE=netlify npx cap run android): local (the default) the local site of npm run dev through adb reverse, netlify the production site (homepage of package.json), netlify-staging the latest deploy of main whether published or not, azure the Azure copy (config.azure.url), azure-staging its staging preview environment, or any https address, such as the tunnel of npm run dev:live or the permalink of one Netlify deploy (https://<deploy id>--<site>.netlify.app)
function siteUrl(name = 'local') {
    const azure = new URL(pkg.config.azure.url);
    const sites = {
        local: `http://localhost:${port}`,
        netlify: pkg.homepage,
        azure: azure.origin,
        'azure-staging': `https://${azure.hostname.replace('.', '-staging.')}`
    };
    if (Object.hasOwn(sites, name)) return sites[name];
    if (name === 'netlify-staging') return netlifyStagingUrl();
    if (/^https:\/\/[^/\s]+$/.test(name)) return name;
    throw new Error(`APP_SITE=${name}: use ${[...Object.keys(sites), 'netlify-staging'].join(', ')} or an https address with no path`);
}
const url = siteUrl(process.env.APP_SITE || undefined);
// The Android package name, com.<first label of the homepage of package.json>.app (com.nicoboga.app for nicoboga.netlify.app), every character a Java identifier can't hold turned into _
const appId = `com.${new URL(pkg.homepage).hostname.split('.')[0].replaceAll(/\W/g, '_')}.app`;

// Two apps side by side on a device: the dev app of the local site (<appId>.dev, "<name> Dev", in android/dev) and the prod app of every other site (<appId>, "<name>", in android/prod); Capacitor writes the id and the name of a project only when npx cap add android creates it, hence one project per app
const local = url.startsWith('http:');

module.exports = {
    appId: local ? `${appId}.dev` : appId,
    // The name of package.json under the icon, with Dev for the app of the local site
    appName: local ? `${pkg.name} Dev` : pkg.name,
    // A page alone (assets/www/index.html), never shown since both apps load server.url: the preview build would put docs/public/ (CVs, certificates, videos) in the app for nothing
    webDir: 'assets/www',
    bundledWebRuntime: false,
    android: { path: local ? 'android/dev' : 'android/prod' },
    // The notifications of the word of the day: assets/notification-icon.xml, copied under this name by android-version.js, in the --blue of css/common.css
    plugins: { LocalNotifications: { smallIcon: 'ic_stat_portfolio', iconColor: '#3e64ff' } },
    // Plain http only for the local site, every other one being https
    server: local ? { url, cleartext: true } : { url }
};
