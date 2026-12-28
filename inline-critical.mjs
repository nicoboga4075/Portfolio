// Inlines the critical CSS of every built page with beasties, a step of the Netlify production build (CONTEXT=production), before minify-css.mjs: the CSS rules a page uses go into a <style> of its head, and its stylesheets load after the first paint (data-href, a <noscript> link for browsers without JS)
// Run on Netlify only, like the netlify-plugin-inline-critical-css it replaces: the production build writes the pages over their sources, so a local run would bake the inlined CSS into the tracked files; node inline-critical.mjs reports/<folder> runs it on a preview build moved there, for a check or a test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Beasties from 'beasties';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENCODING = 'utf-8';

// The pages Eleventy writes: <name>_<lang>.html and 404.html at the root, the articles and the projects in their folders; never the Nunjucks partials of _includes/ nor the vendored or generated HTML
export function builtPages(dir) {
    const { locales } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), ENCODING)).config;
    // A suffix test, not a RegExp built from the data
    const endings = Object.keys(locales).map(lang => `_${lang}.html`);
    const isPage = name => endings.some(ending => name.endsWith(ending));
    const inFolder = folder => {
        const full = path.join(dir, folder);
        return fs.existsSync(full) ? fs.readdirSync(full).filter(isPage).map(name => path.join(full, name)) : [];
    };
    const atRoot = fs.readdirSync(dir).filter(name => isPage(name) || name === '404.html').map(name => path.join(dir, name));
    return [...atRoot, ...inFolder('articles'), ...inFolder('projects')];
}

// The stylesheets beasties defers (media="print" and an inline onload, which a script-src without 'unsafe-inline' refuses) get data-href instead of href: loadDeferredStylesheets() of js/common.js asks for them after the first paint, while a media="print" link downloads during it
export function withDeferredStylesheets(html) {
    return html.replace(/ href="([^"]+)" media="print" onload="this\.media='all'"/g, ' data-href="$1"');
}

// Leaves out the @-webkit-keyframes, which beasties inlines whatever the page uses (it only sorts the unprefixed @keyframes): the 81 of css/animate.min.css weighed 25 KB on the home page, and every browser that reads the site knows @keyframes
export function withoutPrefixedKeyframes(html) {
    const [start, ...blocks] = html.split('@-webkit-keyframes ');
    // Each block ends at the brace that closes its first one; counted, since a regular expression of nested braces backtracks
    return start + blocks.map(block => {
        let depth = 0;
        for (let i = 0; i < block.length; i++) {
            if (block[i] === '{') depth++;
            else if (block[i] === '}' && --depth === 0) return block.slice(i + 1);
        }
        return block;
    }).join('');
}

// One page in place; the stylesheets are read from the root of the site, where css/ lives, whatever the <base> of the page
export async function inlinePage(beasties, file) {
    fs.writeFileSync(file, withoutPrefixedKeyframes(withDeferredStylesheets(await beasties.process(fs.readFileSync(file, ENCODING)))), ENCODING);
}

// Leaves out of css/common.css the @font-face that every page already has in its <style>: declared again by the stylesheet that loads after the first paint, they make the browser pick its fonts anew, and a Poppins that arrived in between replaces the text being read, in spite of its font-display: optional
export function dropInlinedFonts(dir, pages) {
    const stylesheet = path.join(dir, 'css', 'common.css');
    const bare = text => text.replace(/\s/g, '').replaceAll(';}', '}');
    const inlined = pages.map(file => bare(fs.readFileSync(file, ENCODING)));
    const css = fs.readFileSync(stylesheet, ENCODING);
    fs.writeFileSync(stylesheet, css.replace(/@font-face\s*\{[^}]*\}/g, face => inlined.every(html => html.includes(bare(face))) ? '' : face), ENCODING);
}

export async function inlineCritical(dir) {
    const beasties = new Beasties({
        path: dir,
        publicPath: '/',
        // media="print" and an inline onload, both replaced by data-href and js/common.js (withDeferredStylesheets above), since the CSP refuses inline handlers
        preload: 'media',
        noscriptFallback: true,
        // The full stylesheets keep their rules (only the @font-face inlined in every page leave common.css, dropInlinedFonts above): the blog injects articles whose rules the blog page doesn't use, and the theme classes added by the scripts (html.dark-mode) match nothing at build time
        pruneSource: false,
        // Rules of classes the scripts add, which match nothing at build time: the dark and mono themes, set by the inline script of base.njk before the first paint, so a dark page doesn't show light parts while its stylesheets load; the consent banner of a first visit (html.consent-pending, set by that same script), so it shows with the first paint and not once css/common.css arrives; the scroll reveal of app.js (ftco-animated and its fadeInUp), without which the hero stays hidden until app.css arrives
        // And the selectors of a class or id attribute with a value test ([class^="icon-"], [class*=col-]), which beasties (0.5.7 still) wrongly looks up as a whole class name (icon-) and always drops: the base rule of the icon fonts among them, without which no icon glyph nor its @font-face is inlined
        allowRules: [/^html\.dark-mode\b/, /^html\.mono-mode\b/, /^html\.consent-pending\b/, /^html\.page-faded\b/, '.ftco-animated', '.fadeInUp', /\[(?:class|id)[\^*$|~]=/],
        // The @font-face of the fonts the inlined rules use: the Icomoon and Flaticon icons, or the icons show as empty boxes until their stylesheets load, and the local fallbacks of Poppins of css/common.css (src: local(...), sized like Poppins), named through var(--font-family), which beasties resolves since 0.5.6, or the text first shows in an unsized sans-serif and shifts when Poppins arrives; no font preload, beasties would preload the first source of each @font-face, the .eot that no current browser reads
        inlineFonts: true,
        preloadFonts: false,
        compress: true,
        logLevel: 'warn'
    });
    // Every page at once: each one is read, processed and written on its own
    const pages = builtPages(dir);
    await Promise.all(pages.map(file => inlinePage(beasties, file)));
    dropInlinedFonts(dir, pages);
    return pages.length;
}

// The folder given on the command line: only a folder of reports/ (a preview build moved by ELEVENTY_OUTPUT), as serve-build.mjs accepts it, never a path elsewhere on the disk
export function commandLineFolder(arg) {
    const reports = path.join(ROOT, 'reports');
    const dir = path.resolve(ROOT, arg);
    if (!dir.startsWith(reports + path.sep)) {
        throw new Error(`inline-critical: ${arg} is not a folder of reports/`);
    }
    return dir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const arg = process.argv[2];
    if (!arg && process.env.CONTEXT !== 'production') {
        console.warn('inline-critical: skipped, it runs on the Netlify production build only (or on the folder of reports/ given)');
    } else {
        const count = await inlineCritical(arg ? commandLineFolder(arg) : ROOT);
        console.warn(`inline-critical: critical CSS inlined in ${count} pages`);
    }
}
