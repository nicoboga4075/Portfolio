// npm run dev:watch [-- <netlify dev args>]: rebuild .eleventy on every source change while netlify dev serves it, and reload the browser when the output changes.
// This doesn't minify the js copy (a rebuild only re-copies the files that changed).
// npm run dev (--once): build .eleventy a single time, minify its js copy, then serve it the same way, without watching.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const toml = require('toml');

// Every executable is an absolute path: node itself, the project's Eleventy, the global netlify-cli, and taskkill in System32. Nothing is looked up through PATH, and no shell wraps the commands.
const eleventyCli = path.join(__dirname, 'node_modules', '@11ty', 'eleventy', 'cmd.cjs');

// The global netlify-cli, in the global prefix of npm: <prefix>/node_modules on Windows, <prefix>/lib/node_modules on macOS and Linux; npm run dev hands that prefix over as npm_config_global_prefix (a prefix set in an .npmrc included, as on the GitHub runners), else the default one of this node: the folder of node.exe on Windows, the parent of the bin folder of node on macOS and Linux (nvm, Homebrew, the official installer)
function netlifyCliPath(execPath = process.execPath, platform = process.platform, globalPrefix = process.env.npm_config_global_prefix) {
    const windows = platform === 'win32';
    const prefix = globalPrefix || (windows ? path.dirname(execPath) : path.join(path.dirname(execPath), '..'));
    return path.join(prefix, windows ? '' : 'lib', 'node_modules', 'netlify-cli', 'bin', 'run.js');
}

const netlifyCli = netlifyCliPath();
const uglifyScript = path.join(__dirname, 'uglify-code.js');
const taskkill = path.join(process.env.SystemRoot ?? String.raw`C:\Windows`, 'System32', 'taskkill.exe');

// Visitors browse browser-sync on the port of [dev] in netlify.toml (the only localhost origin isTrustedRequest lets call the functions), which proxies netlify dev on a free port the system picks.
const { port: sitePort, staticServerPort, publish } = toml.parse(fs.readFileSync(path.join(__dirname, 'netlify.toml'), 'utf8')).dev;

// netlify dev (27.9.0) answers 403 on Windows for any static file that a _redirects rule matches: its getStatic() builds the path with path.relative, so it hands its own static server /docs\public\CV_en.pdf, which that server refuses. /docs/public/* is matched by such a rule, so the CV and the other public documents never load through the site port. Serve them straight from netlify dev's static server instead (production isn't affected: Netlify runs on Linux), with the headers _headers gives them, which that static server leaves out.
function serveDocsPublic(req, res, next) {
    // new URL resolves any "../" before the prefix is checked.
    const { pathname, search } = new URL(req.url, 'http://localhost');
    if (!['GET', 'HEAD'].includes(req.method) || !pathname.toLowerCase().startsWith('/docs/public/')) {
        return next();
    }
    // The static server of netlify dev ignores Range and always answers the whole file, so a video can't be sought: a range is read from the published copy here, as Netlify answers it in production (206)
    if (req.headers.range) {
        // An encoded slash (..%2f) is decoded only here, after new URL: the file must still be under docs/public of the published folder
        const docs = path.join(__dirname, publish, 'docs', 'public');
        const file = path.resolve(path.join(__dirname, publish), `.${decodeURIComponent(pathname)}`);
        if (!file.toLowerCase().startsWith(docs.toLowerCase() + path.sep)) return next();
        return servePartial(file, req.headers.range, req.method, res, headersFor(pathname), next);
    }
    const upstream = http.request({ host: 'localhost', port: staticServerPort, method: req.method, path: pathname + search }, response => {
        res.writeHead(response.statusCode, { ...response.headers, 'accept-ranges': 'bytes', ...headersFor(pathname) });
        response.pipe(res);
    });
    upstream.on('error', next);
    upstream.end();
}

// The bytes a Range header asks of a file of this size, as { start, end } (end included), or null when the range can't be served (another unit, several ranges, past the end); "bytes=-500" is the last 500 bytes, "bytes=500-" from byte 500 to the end
function parseRange(header, size) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
    if (!match || (match[1] === '' && match[2] === '')) return null;
    const [start, end] = match[1] === '' ? [Math.max(size - Number(match[2]), 0), size - 1] : [Number(match[1]), match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)];
    return start <= end && start < size ? { start, end } : null;
}

// The content types of the public documents, for the partial answers that don't go through the static server
const contentTypes = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt', '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif' };

// Answers the range of a file with 206 and its Content-Range, 416 when the range can't be served, or hands the request on when the file isn't there
function servePartial(file, rangeHeader, method, res, headers, next) {
    fs.stat(file, (error, stats) => {
        if (error || !stats.isFile()) return next();
        const range = parseRange(rangeHeader, stats.size);
        if (!range) {
            res.writeHead(416, { 'content-range': `bytes */${stats.size}` });
            return res.end();
        }
        res.writeHead(206, {
            'content-type': contentTypes[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
            'content-length': range.end - range.start + 1,
            'content-range': `bytes ${range.start}-${range.end}/${stats.size}`,
            'accept-ranges': 'bytes',
            ...headers
        });
        if (method === 'HEAD') return res.end();
        fs.createReadStream(file, range).pipe(res);
    });
}

// The headers _headers sets on a path, as Netlify reads it: a path pattern at the start of a line (* for any rest, :name for one segment), its "Name: value" lines indented below, # for comments. The file is read on every call so an edit applies without a restart; for a header two matching rules both set, the longer pattern wins, as the /docs/public/* rule of _headers expects.
function headersFor(pathname, headersFile = path.join(__dirname, '_headers')) {
    const rules = [];
    for (const raw of fs.readFileSync(headersFile, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const colon = line.indexOf(':');
        // An indented line is a header of the rule above it.
        if (/^\s/.test(raw)) {
            if (rules.length && colon > 0) rules.at(-1).headers.push([line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim()]);
        } else {
            // Any other line starts a rule.
            const source = line.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`).replaceAll('*', '.*').replaceAll(/:\w+/g, '[^/]+');
            rules.push({ pattern: line, match: new RegExp(`^${source}$`), headers: [] });
        }
    }
    const matching = rules.filter(rule => rule.match.test(pathname)).sort((a, b) => a.pattern.length - b.pattern.length);
    return Object.fromEntries(matching.flatMap(rule => rule.headers));
}

// browser-sync watches only this file, which is rewritten at the end of every Eleventy build. Letting it watch .eleventy itself made its process grow past 2 GB in a few rebuilds (each rebuild rewrites every page and, when full, re-copies ~300 MB of static files) until Node ran out of memory. It lives in the temp folder, outside the repo, so it never shows up in git.
const reloadTrigger = path.join(os.tmpdir(), 'portfolio-dev-reload').replaceAll(path.sep, '/');
// The free port netlify dev got, written while it runs so the status line can show it (.netlify is git-ignored)
const proxyPortFile = path.join(__dirname, '.netlify', 'dev-proxy-port');

// The options of dev-watch.js itself, the other arguments going to netlify dev
const OWN_ARGS = new Set(['--once', '--sync', '--adb']);
const once = process.argv.includes('--once');
const netlifyArgs = process.argv.slice(2).filter(arg => !OWN_ARGS.has(arg.split('=')[0]));

// How --sync lines up the scroll of the browsers: section (the default) at the same place of the same section whatever the layout, percent at the same share of the page height (browser-sync's own way, off when the layouts differ), pixel at the same offset
const SYNC_MODES = ['section', 'percent', 'pixel'];
function syncModeFor(argv) {
    const arg = argv.find(item => item === '--sync' || item.startsWith('--sync='));
    if (!arg) return null;
    const mode = arg.split('=')[1] ?? 'section';
    if (!SYNC_MODES.includes(mode)) throw new Error(`Unknown --sync=${mode}: use --sync, --sync=${SYNC_MODES.join(', --sync=')}`);
    return mode;
}

// The place of the page at offset y, as the section at the top of the viewport and the share of it already scrolled past; above the first section or at the very bottom (where the last sections never reach the top), the share of the whole page instead. Anchors are { id, top, height } sorted by top. Its source runs in the browser too, so it uses nothing from this file.
function sectionAt(anchors, y, maxScroll) {
    const anchor = y < maxScroll - 1 ? anchors.findLast(item => item.top <= y + 1) : undefined;
    if (anchor) return { id: anchor.id, ratio: anchor.height ? (y - anchor.top) / anchor.height : 0 };
    return { id: null, ratio: maxScroll > 0 ? Math.min(y / maxScroll, 1) : 0 };
}

// The offset of that place in this browser's layout: the same share of the same section, else of the whole page (a section missing on this page, or none sent). Runs in the browser too.
function scrollTargetFor(position, anchors, maxScroll) {
    const anchor = position.id ? anchors.find(item => item.id === position.id) : undefined;
    return Math.round(anchor ? anchor.top + position.ratio * anchor.height : position.ratio * maxScroll);
}

// Runs in each browser, added to the client script of browser-sync (same origin, so the CSP lets it through): sends the place of each scroll as a scroll:section event, which the server relays to the other browsers as one of its clientEvents, and moves to the place the others send, on the same page only; a scroll it caused itself is not sent back
function syncScrollBySection(window, placeAt, offsetOf) {
    const document = window.document;
    const anchors = () => [...document.querySelectorAll('section[id]')]
        .filter(element => element.offsetHeight && !['fixed', 'sticky'].includes(window.getComputedStyle(element).position))
        .map(element => ({ id: element.id, top: element.getBoundingClientRect().top + window.scrollY, height: element.offsetHeight }))
        .sort((a, b) => a.top - b.top);
    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    let quietUntil = 0;
    const start = () => {
        const socket = window.___browserSync___?.socket;
        if (!socket) {
            setTimeout(start, 200);
            return;
        }
        let frame = 0;
        window.addEventListener('scroll', () => {
            if (Date.now() < quietUntil || frame) return;
            frame = window.requestAnimationFrame(() => {
                frame = 0;
                socket.emit('scroll:section', { path: window.location.pathname, ...placeAt(anchors(), window.scrollY, maxScroll()) });
            });
        }, { passive: true });
        socket.on('scroll:section', position => {
            if (position.path !== window.location.pathname) return;
            quietUntil = Date.now() + 200;
            window.scrollTo({ top: offsetOf(position, anchors(), maxScroll()), behavior: 'instant' });
        });
    };
    start();
}

// The browser-sync options of --sync: a click or a change of page in one browser is played in every other one on the site port, the computer and a phone through adb reverse side by side, and the scroll as syncModeFor says; the forms stay out, so a typed text or a sent contact form is never repeated, and without --sync nothing is mirrored
function syncOptionsFor(argv) {
    const mode = syncModeFor(argv);
    if (!mode) return { ghostMode: false };
    const options = { ghostMode: { clicks: true, scroll: mode !== 'section', location: true, forms: false }, scrollProportionally: mode === 'percent' };
    if (mode !== 'section') return options;
    const clientEvents = [...require('browser-sync/dist/default-config').clientEvents, 'scroll:section'];
    const plugin = { plugin() {}, hooks: { 'client:js': `;(${syncScrollBySection})(window, ${sectionAt}, ${scrollTargetFor});` } };
    return { ...options, clientEvents, plugins: [plugin] };
}
// Read once the script runs, so a wrong --sync stops it before anything starts
let syncOptions = { ghostMode: false };
const children = [];

// Only Eleventy's output is captured (to spot the end of its first build); netlify dev keeps the real terminal, otherwise it takes stdout for a non-interactive shell and can sit there without ever starting.
function run(script, args, env, stdout) {
    const child = spawn(process.execPath, [script, ...args], {
        stdio: ['inherit', stdout, 'inherit'],
        env: { ...process.env, ...env }
    });
    children.push(child);
    child.on('exit', () => shutdown());
    return child;
}

// A build step of --once: runs to completion instead of shutting everything down when it exits, and aborts the script if it fails.
function runStep(script, args, env) {
    return new Promise(resolve => {
        const child = spawn(process.execPath, [script, ...args], {
            stdio: 'inherit',
            env: { ...process.env, ...env }
        });
        children.push(child);
        child.on('exit', code => (code === 0 ? resolve() : process.exit(code ?? 1)));
    });
}

// netlify dev starts its own child processes: on Windows taskkill /T stops the whole tree, which nothing else would; on macOS and Linux SIGTERM, on which netlify dev stops its own children (and Ctrl+C already reaches the whole foreground process group there)
function stopTree(pid, platform = process.platform, kill = process.kill) {
    if (platform === 'win32') {
        spawn(taskkill, ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
        return;
    }
    try {
        kill(pid, 'SIGTERM');
    } catch {
        // The process is already gone
    }
}

function shutdown() {
    fs.rmSync(proxyPortFile, { force: true });
    for (const child of children) {
        if (child.exitCode === null) {
            stopTree(child.pid);
        }
    }
    process.exit();
}


// Calls back with a port no program listens on, the one the system gives to a server on port 0, closed right away for netlify dev to take.
function freePort(callback) {
    const probe = http.createServer().listen(0, 'localhost', () => {
        const { port } = probe.address();
        probe.close(() => callback(port));
    });
}

// Calls back once netlify dev answers on its port (any status): it takes about a minute to start.
function whenNetlifyAnswers(netlifyPort, callback) {
    const request = http.get({ host: 'localhost', port: netlifyPort, path: '/' }, response => {
        response.resume();
        callback();
    });
    request.on('error', () => setTimeout(() => whenNetlifyAnswers(netlifyPort, callback), 1000));
}

function startServing() {
    freePort(netlifyPort => serveThrough(netlifyPort));
}

function serveThrough(netlifyPort) {
    fs.mkdirSync(path.dirname(proxyPortFile), { recursive: true });
    fs.writeFileSync(proxyPortFile, String(netlifyPort));
    run(netlifyCli, ['dev', '--port', String(netlifyPort), ...netlifyArgs], {}, 'inherit');
    // browser-sync starts, and opens the site port in the browser, only once netlify dev answers: earlier, the tab would open on a proxy error (netlify dev itself no longer opens its own port, see autoLaunch in netlify.toml).
    // Required here rather than at the top, so a test that requires this file for headersFor doesn't load browser-sync.
    whenNetlifyAnswers(netlifyPort, () => require('browser-sync').create().init({
        proxy: `http://localhost:${netlifyPort}`,
        port: sitePort,
        // One full reload per build (css included), triggered by the file above.
        files: once ? [] : reloadTrigger,
        middleware: [serveDocsPublic],
        open: 'local',
        notify: false,
        ui: false,
        ...syncOptions,
        // Its client as a plain <script src="/browser-sync/browser-sync-client.js">, on the page's own origin, rather than the inline script that writes it, which the CSP of _headers (served by netlify dev, script-src without 'unsafe-inline') refuses: the reload after each build would stop
        script: { domain: () => '' }
    }));
}

// The preview build of .eleventy/, its pages minified as in production (formatHtml of .eleventy.js)
const previewEnv = { ELEVENTY_PREVIEW: '1' };

async function buildOnce() {
    await runStep(eleventyCli, [], previewEnv);
    await runStep(uglifyScript, ['.eleventy/js'], {});
    startServing();
}

function watch() {
    let servingStarted = false;
    // --incremental keeps a rebuild to ~0.3s for a css/js edit and ~2-3s for an include, layout or _data edit (each of those rebuilt the pages that use it in a test), against a full rebuild of all 36 pages plus a re-copy of every static file otherwise. Not tested: edits to .eleventy.js or package.json (the source of the routes/linkedin/siteLanguages globals) - restart this script after those if a page looks stale.
    const eleventy = run(eleventyCli, ['--watch', '--incremental'], previewEnv, 'pipe');
    eleventy.stdout.on('data', chunk => {
        process.stdout.write(chunk);
        const output = chunk.toString();
        // Eleventy ends every build with a "Copied N Wrote M files" line.
        if (servingStarted && output.includes('Wrote')) {
            fs.writeFileSync(reloadTrigger, String(Date.now()));
        }
        // Wait for the first build to land, otherwise netlify dev would serve an empty .eleventy.
        if (!servingStarted && output.includes('Watching')) {
            servingStarted = true;
            startServing();
        }
    });
}

module.exports = { headersFor, parseRange, servePartial, netlifyCliPath, stopTree, syncModeFor, sectionAt, scrollTargetFor, syncOptionsFor };

// The servers start only when the file runs as a script (npm run dev), not when a test requires it for headersFor, parseRange or servePartial.
if (require.main?.filename === __filename) {
    fs.writeFileSync(reloadTrigger, '');
    if (!fs.existsSync(netlifyCli)) {
        console.error(`netlify-cli not found at ${netlifyCli}: install it globally with npm install -g netlify-cli.`);
        process.exit(1);
    }
    try {
        syncOptions = syncOptionsFor(process.argv);
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    // With --adb (npm run dev:watch -- --adb), adb-reverse.js --watch forwards the site port again to each Android device each time it connects, so the phone never loses the site; started apart from run(), since a missing adb only logs its error and the site goes on
    if (process.argv.includes('--adb')) children.push(spawn(process.execPath, [path.join(__dirname, 'adb-reverse.js'), '--watch'], { stdio: 'inherit' }));
    if (once) {
        buildOnce().catch(error => {
            console.error(error);
            // shutdown()'s bare process.exit() picks this up.
            process.exitCode = 1;
            shutdown();
        });
    } else {
        watch();
    }
}
