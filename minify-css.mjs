// Minifies the stylesheets of the built site with lightningcss, the last step of the Netlify production build (CONTEXT=production), after inline-critical.mjs, which reads them as written
// Run on the production build only, like inline-critical.mjs, since it writes over css/; node minify-css.mjs reports/<folder> runs it on a preview build moved there, for a check or a test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'lightningcss';
import { commandLineFolder } from './inline-critical.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Minifies every stylesheet of css/ but the vendored *.min.css; no browser targets, so lightningcss neither adds nor drops a prefix or a fallback, and a stylesheet it can't read stops the build
export function minifyCss(dir) {
    const folder = path.join(dir, 'css');
    const files = fs.readdirSync(folder).filter(name => name.endsWith('.css') && !name.endsWith('.min.css'));
    let before = 0;
    let after = 0;
    for (const name of files) {
        const file = path.join(folder, name);
        const source = fs.readFileSync(file);
        const { code } = transform({ filename: name, code: source, minify: true });
        fs.writeFileSync(file, code);
        before += source.length;
        after += code.length;
    }
    return { files, before, after };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const arg = process.argv[2];
    if (!arg && process.env.CONTEXT !== 'production') {
        console.warn('minify-css: skipped, it runs on the Netlify production build only (or on the folder of reports/ given)');
    } else {
        const { files, before, after } = minifyCss(arg ? commandLineFolder(arg) : ROOT);
        console.warn(`minify-css: ${files.length} stylesheets, ${before} bytes down to ${after}`);
    }
}
