#!/usr/bin/env node
// Checks that every external link of the site answers 200 after its redirects and that its page is not a "soft 404" (a 200 whose DOM says 404 / not found).
// Usage: npm run check:links [-- --only=<text>] [--timeout=<ms>] (exit 1 on a broken link; links blocked by an anti-bot are printed but don't fail, and those opened in a browser lately, in checked-by-hand.json, are only counted)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const arg = name => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const only = arg('only');
const timeout = Number(arg('timeout') ?? 20000);
const CONCURRENCY = 8;
// A 429 (too many requests) is tried again once, after the Retry-After of the host, this one when it gives none, never longer than the cap
const RETRY_AFTER_DEFAULT_S = 5;
const RETRY_AFTER_MAX_S = 30;
// A link blocked by an anti-bot and opened in a browser stays checked for this many days, then is listed again
const MANUAL_MAX_AGE_DAYS = 90;
const MANUAL_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'checked-by-hand.json');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).homepage;

// Hosts that are not pages to visit: code samples, font preconnects and the site itself.
const SKIPPED_HOSTS = [/(^|\.)example\.com$/, /(^|\.)exemple\.com$/, /^fonts\.(googleapis|gstatic)\.com$/, /^localhost$/, /^127\.0\.0\.1$/];
const siteHost = site ? new URL(site).host : 'nicoboga.netlify.app';
// Status codes an anti-bot answers (202 is the Amazon challenge page) to a script while a browser gets the page: a warning to check by hand, not an error.
const BLOCKED = new Set([202, 401, 403, 429, 503, 999]);
// What a "page not found" says in its title or its headings, in English and French.
const NOT_FOUND = /\b404\b|not found|page (?:introuvable|non trouv[ée]e)|n['’]existe (?:pas|plus)|doesn['’]t exist|does not exist|no longer (?:exists|available)|cette page est introuvable/i;

// The source files whose links reach the built site: pages, includes, articles, projects and data.
function sourceFiles() {
    const files = [];
    const add = (dir, ext) => {
        for (const name of fs.readdirSync(path.join(ROOT, dir))) {
            if (ext.some(e => name.endsWith(e))) files.push(path.posix.join(dir, name));
        }
    };
    add('.', ['.html']);
    for (const dir of ['_includes', 'articles', 'projects']) add(dir, ['.html', '.njk']);
    add('_data', ['.json']);
    return files.map(f => f.replace(/^\.\//, ''));
}

// A link that ends with a slash, with the files that hold it: the portfolio writes its links without one.
const trailingSlashes = new Map();

// The external link a raw match stands for, or null when it is not one to check.
function toLink(raw) {
    // Templated URLs ({{ ... }}) are built at compile time: they are not real links.
    if (raw.includes('{{') || raw.includes('{%')) return null;
    let url = raw.replaceAll('&amp;', '&');
    // A trailing punctuation mark ends the sentence, not the URL.
    while (/[.,;:!?]$/.test(url)) url = url.slice(0, -1);
    let host;
    try {
        host = new URL(url).hostname;
    } catch {
        return null;
    }
    if (host === siteHost || SKIPPED_HOSTS.some(re => re.test(host))) return null;
    if (only && !url.includes(only)) return null;
    return url;
}

// Only a whole link (an href or a JSON value) counts: a template prefix such as urlPrefix = "https://.../", or the JSON value of a key ending in Prefix ("subscribePrefix": "https://.../"), is completed later.
function isWholeLink(text, index) {
    const before = text.slice(Math.max(0, index - 12), index);
    if (/Prefix"\s*:\s*"$/.test(text.slice(Math.max(0, index - 40), index))) return false;
    return before.endsWith('href="') || (before.endsWith('"') && before.slice(0, -1).trimEnd().endsWith('":'));
}

const addTo = (map, url, file) => {
    if (!map.has(url)) map.set(url, new Set());
    map.get(url).add(file);
};

// Every external URL with the files that hold it.
function collectLinks() {
    const links = new Map();
    for (const file of sourceFiles()) {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
        for (const { 0: raw, index } of text.matchAll(/https?:\/\/[^\s"'<>`\\)]+/g)) {
            const url = toLink(raw);
            if (!url) continue;
            if (url.endsWith('/') && isWholeLink(text, index)) addTo(trailingSlashes, url, file);
            addTo(links, url, file);
        }
    }
    return links;
}

// The html without its open ... close blocks (scripts, styles, comments), found with indexOf rather than a backtracking regex.
function stripBlocks(html, open, close) {
    const lower = html.toLowerCase();
    let out = '';
    let from = 0;
    let start = lower.indexOf(open);
    while (start !== -1) {
        out += html.slice(from, start);
        const end = lower.indexOf(close, start);
        from = end === -1 ? html.length : end + close.length;
        start = lower.indexOf(open, from);
    }
    return out + html.slice(from);
}

// The inner html of every <tag ...>...</tag> of the page.
function innerHtml(html, tag) {
    const lower = html.toLowerCase();
    const found = [];
    let start = lower.indexOf(`<${tag}`);
    while (start !== -1) {
        const next = lower[start + tag.length + 1];
        const open = lower.indexOf('>', start);
        const close = lower.indexOf(`</${tag}>`, open);
        if (open === -1 || close === -1) break;
        // <h1 must not match <h10 nor <title match <titlebar: the tag name ends with > or a space.
        if (next === '>' || /\s/.test(next)) found.push(html.slice(open + 1, close));
        start = lower.indexOf(`<${tag}`, start + 1);
    }
    return found;
}

// The text of an html fragment, with its tags turned into spaces and its whitespace collapsed, split on single characters rather than a backtracking regex.
function textOf(fragment) {
    const text = fragment.split('<').map((part, i) => (i ? part.slice(part.indexOf('>') + 1) : part)).join(' ');
    return text.split(/\s/).filter(Boolean).join(' ');
}

// The visible text of the title and the h1 / h2 headings, where a "not found" page says so.
function notFoundSignal(html) {
    let clean = html;
    for (const [open, close] of [['<script', '</script>'], ['<style', '</style>'], ['<!--', '-->']]) clean = stripBlocks(clean, open, close);
    const parts = ['title', 'h1', 'h2'].flatMap(tag => innerHtml(clean, tag)).map(textOf);
    return parts.find(p => p && NOT_FOUND.test(p));
}

// The links blocked by an anti-bot that a browser opened, by address: the date of that check (YYYY-MM-DD)
const checkedByHand = fs.existsSync(MANUAL_FILE) ? JSON.parse(fs.readFileSync(MANUAL_FILE, 'utf8')) : {};
const today = new Date().toISOString().slice(0, 10);
const daysSince = date => Math.floor((Date.parse(today) - Date.parse(date)) / 86_400_000);
// The date a browser last opened this link, when it is recent enough to count, a date in the future or not a date never counting
function recentCheck(url) {
    const date = checkedByHand[url];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || Number.isNaN(Date.parse(date))) return null;
    const age = daysSince(date);
    return age >= 0 && age <= MANUAL_MAX_AGE_DAYS ? date : null;
}

// The seconds to wait before trying a 429 again: its Retry-After in seconds or as a date, the default without one, within the cap
function retryDelay(header) {
    const seconds = /^\d+$/.test(header ?? '') ? Number(header) : (Date.parse(header ?? '') - Date.now()) / 1000;
    return Math.min(Math.max(Number.isNaN(seconds) ? RETRY_AFTER_DEFAULT_S : Math.ceil(seconds), 0), RETRY_AFTER_MAX_S);
}

// A link still blocked after its retry counts as checked when a browser opened it lately
async function check(url) {
    let result = await checkOnce(url);
    if (result.status === 429) {
        await new Promise(resolve => setTimeout(resolve, retryDelay(result.retryAfter) * 1000));
        result = await checkOnce(url);
    }
    const checked = result.level === 'blocked' && recentCheck(url);
    return checked ? { level: 'manual', message: `${result.message.replace(' (anti-bot, check it in a browser)', '')}, opened in a browser on ${checked}` } : result;
}

async function checkOnce(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const res = await fetch(url, {
            redirect: 'follow',
            signal: controller.signal,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
                'Sec-Fetch-Dest': 'document',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Site': 'none'
            }
        });
        const final = res.url !== url ? ` → ${res.url}` : '';
        if (BLOCKED.has(res.status)) {
            return { level: 'blocked', status: res.status, retryAfter: res.headers.get('retry-after'), message: `${res.status}${final} (anti-bot, check it in a browser)` };
        }
        if (res.status !== 200) return { level: 'error', message: `${res.status}${final}` };
        // Only an HTML page has a DOM to read: a PDF or an image answering 200 is fine.
        if (!(res.headers.get('content-type') ?? '').includes('html')) return { level: 'ok' };
        const signal = notFoundSignal(await res.text());
        if (signal) return { level: 'error', message: `200${final} but its page says "${signal.slice(0, 80)}"` };
        return { level: 'ok' };
    } catch (err) {
        const reason = err.name === 'AbortError' ? `timeout after ${timeout} ms` : (err.cause?.code ?? err.message);
        return { level: 'error', message: reason };
    } finally {
        clearTimeout(timer);
    }
}

const links = collectLinks();
const urls = [...links.keys()];
const results = new Map();
let next = 0;
// A small pool of workers so that a slow host doesn't hold the others back.
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, async () => {
    while (next < urls.length) {
        const url = urls[next++];
        results.set(url, await check(url));
    }
}));

const byLevel = level => urls.filter(u => results.get(u).level === level);
const print = (out, mark, url) => out(`  ${mark} ${url}\n      ${results.get(url).message}\n      in ${[...links.get(url)].join(', ')}`);
const blocked = byLevel('blocked');
const errors = byLevel('error');
const manual = byLevel('manual');
// The entries of checked-by-hand.json whose link is no longer on the site, unless --only leaves links out
const stale = only ? [] : Object.keys(checkedByHand).filter(url => !links.has(url));
if (manual.length) {
    console.log(`\n${manual.length} link(s) blocked by an anti-bot but opened in a browser less than ${MANUAL_MAX_AGE_DAYS} days ago (${path.basename(MANUAL_FILE)}):`);
    for (const url of manual) console.log(`  ✓ ${url}\n      ${results.get(url).message}`);
}
if (stale.length) {
    console.log(`\n${stale.length} link(s) of ${path.basename(MANUAL_FILE)} no longer on the site (remove them):`);
    for (const url of stale) console.log(`  - ${url}`);
}
if (blocked.length) {
    console.log(`\n${blocked.length} link(s) blocked by an anti-bot:`);
    for (const url of blocked) print(console.log, '?', url);
}
if (errors.length) {
    console.error(`\n${errors.length} broken link(s):`);
    for (const url of errors) print(console.error, '✖', url);
}
if (trailingSlashes.size) {
    console.error(`\n${trailingSlashes.size} link(s) ending with a slash (remove it):`);
    for (const [url, files] of trailingSlashes) console.error(`  ✖ ${url}\n      in ${[...files].join(', ')}`);
}
if (errors.length || trailingSlashes.size) process.exit(1);
console.log(`\nExternal links are alive: ${urls.length - blocked.length - manual.length} answer 200 with no 404 in their page, ${manual.length} checked by hand lately, ${blocked.length} to check by hand.`);
