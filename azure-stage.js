// Prepares the Azure Static Web Apps deploy of the built site: copies the public files only into a clean folder (.azure/ by default), points the videos at the Azure Blob Storage container, and writes staticwebapp.config.json from _redirects and _headers, so Azure serves the same pages, rewrites and headers as Netlify.
// Netlify publishes the whole repository root and hides the rest with the 404! rules of _redirects; Azure gets the public files alone, so nothing has to be hidden.
// Usage: node azure-stage.js [--from=<built site, . by default (the in-place production build), .eleventy for the preview build>] [--out=<folder, .azure by default>]
// The videos stay out of the folder (the Free plan holds 250 MB): the address of their container (config.azure.videoBaseUrl of package.json, or AZURE_VIDEO_BASE_URL) replaces docs/public/ in their src.

const fs = require("node:fs");
const path = require("node:path");

// The address of the videos container, from config.azure of package.json
const VIDEO_BASE_URL = require("./package.json").config.azure.videoBaseUrl;
// The public folders and root files, as Eleventy passes them through (passthroughDirs and passthroughFiles of .eleventy.js), plus what the build writes; _redirects, _headers and package.json are Netlify inputs, not pages
const DIRS = ["images", "css", "js", "fonts", "docs/public", "api", "feed"];
const FILES = ["404.html", "service-worker.js", "site.webmanifest", "robots.txt", "googled72e0253bbe65a2f.html", "favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png", "android-chrome-192x192.png", "android-chrome-512x512.png", "sitemap.xml", "feed_en.xml", "feed_fr.xml"];
// The Jest tests next to the site scripts and the videos, kept out of the deploy
const SKIPPED = [/\.test\.js$/, /\.mp4$/i];
// The types Azure doesn't know by itself
const MIME_TYPES = { ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".avif": "image/avif" };

// The rules of _redirects that serve a page: the 301 redirects and the 200 rewrites, never the 404! rules that hide the repository files Azure never receives
function parseRedirects(text) {
    const redirects = [];
    const rewrites = [];
    for (const line of text.split(/\r?\n/)) {
        const [from, to, status] = line.trim().split(/\s+/);
        // A comment, a blank line or a rule that hides a file
        if (!from || from.startsWith("#") || !status) continue;
        // A redirect to another address (/ to /en)
        if (status.startsWith("301")) redirects.push({ route: from, redirect: to, statusCode: 301 });
        // A pretty address served from a page file (/en from /index_en.html), the splat rule of /docs/public/* excepted: Azure serves that folder as it is
        else if (status === "200" && !from.includes("*")) rewrites.push({ route: from, rewrite: to });
    }
    return { redirects, rewrites };
}

// The header blocks of _headers, as { path, headers }: a path at the start of a line, its headers indented under it
function parseHeaders(text) {
    const blocks = [];
    for (const line of text.split(/\r?\n/)) {
        // A comment or a blank line
        if (!line.trim() || line.trim().startsWith("#")) continue;
        // A header of the current path
        if (/^\s/.test(line)) {
            const at = line.indexOf(":");
            blocks.at(-1).headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
        }
        // A new path
        else blocks.push({ path: line.trim(), headers: {} });
    }
    return blocks;
}

// The Content-Security-Policy with the origin of the videos added to media-src
function allowVideos(csp, videoBase) {
    const origin = new URL(videoBase).origin;
    return csp.replace(/media-src ([^;]*)/, `media-src $1 ${origin}`);
}

// staticwebapp.config.json: the redirects and rewrites of _redirects, the headers of _headers (those of /* for every response, the others on their path), the 404 page for any unknown address
function buildConfig(redirectsText, headersText, videoBase) {
    const { redirects, rewrites } = parseRedirects(redirectsText);
    const blocks = parseHeaders(headersText);
    const globalHeaders = { ...blocks.find(block => block.path === "/*")?.headers };
    if (globalHeaders["Content-Security-Policy"]) globalHeaders["Content-Security-Policy"] = allowVideos(globalHeaders["Content-Security-Policy"], videoBase);
    // The paths of the files Azure receives; the Netlify functions and the repository folders kept out of search results only exist on Netlify
    const headerRoutes = blocks
        .filter(block => block.path !== "/*" && !block.path.startsWith("/.netlify/"))
        .map(block => ({ route: block.path, headers: block.headers }))
        // Longest path first: Netlify gives a conflicting header to the longer path (/docs/public/* over /docs/*), where Azure takes the first route that matches and refuses to deploy a route a wildcard above it covers
        .sort((a, b) => b.route.length - a.route.length);
    // The page files themselves answer a 404, as the 404! rules of _redirects make them on Netlify: a page has one address, its pretty one (the rewrites still reach them)
    const hiddenFiles = rewrites.map(rule => ({ route: rule.rewrite, statusCode: 404 }));
    // The default file of the deploy folder (stage) redirects as / does
    const home = redirects.find(rule => rule.route === "/");
    const indexFile = home ? [{ route: "/index.html", redirect: home.redirect, statusCode: 301 }] : [];
    return {
        routes: [...redirects, ...indexFile, ...rewrites, ...hiddenFiles, ...headerRoutes],
        responseOverrides: { 404: { rewrite: "/404.html", statusCode: 404 } },
        globalHeaders,
        mimeTypes: MIME_TYPES
    };
}

// A page with its videos read from the Azure container instead of docs/public/
function pointVideos(html, videoBase) {
    return html.replace(/src="\/?docs\/public\/([\w.-]+\.mp4)"/gi, `src="${videoBase}/$1"`);
}

// Copies a file into the deploy folder, its videos pointed at the container when it is a page; true when copied
function copyFile(from, to, videoBase) {
    if (SKIPPED.some(pattern => pattern.test(from))) return false;
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (from.endsWith(".html")) fs.writeFileSync(to, pointVideos(fs.readFileSync(from, "utf8"), videoBase));
    else fs.copyFileSync(from, to);
    return true;
}

// Copies a folder, file by file; the number of files copied
function copyDir(from, to, videoBase) {
    let count = 0;
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
        const source = path.join(from, entry.name);
        const target = path.join(to, entry.name);
        count += entry.isDirectory() ? copyDir(source, target, videoBase) : Number(copyFile(source, target, videoBase));
    }
    return count;
}

// Fills the deploy folder from the built site: the pages the rewrites serve, the public folders and files, then the default file and staticwebapp.config.json; a file the build did not write fails, so a broken build never deploys half a site
function stage({ from = ".", out = ".azure", videoBase = VIDEO_BASE_URL } = {}) {
    const redirectsText = fs.readFileSync(path.join(from, "_redirects"), "utf8");
    const config = buildConfig(redirectsText, fs.readFileSync(path.join(from, "_headers"), "utf8"), videoBase);
    const pages = config.routes.filter(route => route.rewrite).map(route => route.rewrite.slice(1));
    fs.rmSync(out, { recursive: true, force: true });
    let count = 0;
    for (const file of new Set([...pages, ...FILES])) {
        const source = path.join(from, file);
        if (!fs.existsSync(source)) throw new Error(`${source} is missing: build the site first`);
        count += Number(copyFile(source, path.join(out, file), videoBase));
    }
    for (const dir of DIRS) {
        const source = path.join(from, dir);
        if (!fs.existsSync(source)) throw new Error(`${source} is missing: build the site first`);
        count += copyDir(source, path.join(out, dir), videoBase);
    }
    // The default file the deploy action asks for at the root of the folder (index.html), never served: the redirect of / answers first, and /index.html redirects the same way
    const home = config.routes.find(route => route.route === "/")?.redirect ?? "/";
    fs.writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Portfolio</title><meta http-equiv="refresh" content="0; url=${home}"></head><body><a href="${home}">Portfolio</a></body></html>\n`);
    fs.writeFileSync(path.join(out, "staticwebapp.config.json"), `${JSON.stringify(config, null, 2)}\n`);
    return { count, routes: config.routes.length };
}

module.exports = { parseRedirects, parseHeaders, allowVideos, buildConfig, pointVideos, stage };

if (require.main?.filename === __filename) {
    const option = name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.split("=")[1];
    const { count, routes } = stage({ from: option("from"), out: option("out"), videoBase: process.env.AZURE_VIDEO_BASE_URL || undefined });
    process.stdout.write(`Azure deploy folder ready: ${count} files, ${routes} routes in staticwebapp.config.json\n`);
}
