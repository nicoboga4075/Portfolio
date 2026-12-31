// Cuts the Icomoon font and its stylesheet down to the icons the built site names (about 130 of 1,600, 139 KiB of font on the critical path otherwise), just before inline-critical.mjs, which inlines the @font-face changed here in the pages
// Run on the Netlify production build only, like inline-critical.mjs, since it writes over css/icomoon.css; node subset-icons.mjs reports/<folder> runs it on a preview build moved there, for a check or a test
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { builtPages, commandLineFolder } from './inline-critical.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENCODING = 'utf-8';
const FONT_URL = '/fonts/icomoon/icomoon.woff2';

// The class of every icon the built site names: its pages, and the scripts and stylesheets of the site, which add some at runtime; never the vendored files, nor css/icomoon.css, which names them all
export function usedIcons(dir) {
    const inFolder = (folder, extension, skipped) => fs.readdirSync(path.join(dir, folder), { recursive: true }).filter(name => name.endsWith(extension) && !name.endsWith(`.min${extension}`) && !skipped.includes(name)).map(name => path.join(dir, folder, name));
    const files = [...builtPages(dir), ...inFolder('js', '.js', []), ...inFolder('css', '.css', ['icomoon.css', 'flaticon.css'])];
    return new Set(files.flatMap(file => fs.readFileSync(file, ENCODING).match(/\bicon-[\w-]+/g) ?? []));
}

// The character of each icon class, read from the rules .icon-<name>:before{content:"\f069"} of css/icomoon.css
export function iconCharacters(css) {
    const characters = new Map();
    for (const rule of css.split('}')) {
        const open = rule.lastIndexOf('{');
        const code = /^\s*content:\s*"\\([\da-f]+)"/i.exec(rule.slice(open + 1))?.[1];
        if (open === -1 || !code) continue;
        const selectors = rule.slice(0, open);
        for (const [, name] of selectors.matchAll(/\.(icon-[\w-]+)/g)) {
            characters.set(name, String.fromCodePoint(Number.parseInt(code, 16)));
        }
    }
    return characters;
}

// The stylesheet without the rules of the icons the site doesn't use: only the rules made of .icon-<name>:before selectors alone, each selector checked on its own, so the @font-face and the base rule of the icons stay
export function dropUnusedRules(css, used) {
    // Cut at each closing brace, as iconCharacters does: a regular expression over the whole stylesheet backtracks on a long text without braces
    const rules = css.split('}');
    const rest = rules.pop();
    const kept = rules.map(rule => {
        const open = rule.lastIndexOf('{');
        const names = rule.slice(0, Math.max(open, 0)).split(',').map(selector => /^\.(icon-[\w-]+)::?before$/.exec(selector.trim())?.[1]);
        if (!names.every(Boolean)) return `${rule}}`;
        const selectors = names.filter(name => used.has(name)).map(name => `.${name}:before`).join(',');
        return selectors && `${selectors}${rule.slice(open)}}`;
    });
    return kept.join('') + rest;
}

// Writes the smaller font next to the full one and points css/icomoon.css, left with the rules of these icons, to it: named after its content, since _headers lets browsers keep a file for a year and a new icon would stay an empty box for them; the full fonts stay served, for a stylesheet still in a cache
export async function subsetIcons(dir) {
    const stylesheet = path.join(dir, 'css', 'icomoon.css');
    const css = fs.readFileSync(stylesheet, ENCODING);
    if (!css.includes(FONT_URL)) {
        throw new Error(`subset-icons: ${FONT_URL} is not in css/icomoon.css`);
    }
    const characters = iconCharacters(css);
    // A class that is not an icon of the font (icon-chess, drawn by css/app.css) has no character
    const used = usedIcons(dir);
    const text = [...used].filter(name => characters.has(name)).map(name => characters.get(name)).sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');
    if (!text) {
        throw new Error('subset-icons: no icon of css/icomoon.css is used in the built site');
    }
    const full = fs.readFileSync(path.join(dir, FONT_URL));
    const subset = await subsetFont(full, text, { targetFormat: 'woff2' });
    const hash = crypto.createHash('sha256').update(subset).digest('hex').slice(0, 10);
    const url = FONT_URL.replace('.woff2', `-${hash}.woff2`);
    fs.writeFileSync(path.join(dir, url), subset);
    fs.writeFileSync(stylesheet, dropUnusedRules(css, used).replace(FONT_URL, url), ENCODING);
    return { url, icons: new Set(text).size, before: full.length, after: subset.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const arg = process.argv[2];
    if (!arg && process.env.CONTEXT !== 'production') {
        console.warn('subset-icons: skipped, it runs on the Netlify production build only (or on the folder of reports/ given)');
    } else {
        const { url, icons, before, after } = await subsetIcons(arg ? commandLineFolder(arg) : ROOT);
        console.warn(`subset-icons: ${icons} icons kept in ${url}, ${before} bytes down to ${after}`);
    }
}
