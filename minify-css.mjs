// Minifies the stylesheets of the built site with lightningcss and cuts Bootstrap and Animate.css down to the rules the site uses, a step of the Netlify production build (CONTEXT=production), after inline-critical.mjs, which reads them as written
// Run on the production build only, like inline-critical.mjs, since it writes over css/; node minify-css.mjs reports/<folder> runs it on a preview build moved there, for a check or a test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'lightningcss';
import { builtPages, commandLineFolder } from './inline-critical.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// The stylesheets cut down to the rules the site uses: the others are written for the site, or small
const TRIMMED = new Set(['bootstrap.min.css', 'animate.min.css']);

// Tells whether the built site may use a class or an id: any word of its pages and of its scripts, vendored ones included (the plugins of Bootstrap add classes too), or a name starting with a word that ends with a hyphen, which a script completes ('bs-tooltip-' + placement); a word that is no class only keeps a rule too many
export function usedNames(dir) {
    const scripts = fs.readdirSync(path.join(dir, 'js'), { recursive: true }).filter(name => name.endsWith('.js')).map(name => path.join(dir, 'js', name));
    const words = new Set([...builtPages(dir), ...scripts].flatMap(file => fs.readFileSync(file, 'utf-8').match(/[\w-]+/g) ?? []));
    const starts = [...words].filter(word => /^[a-z].*-$/i.test(word));
    return name => words.has(name) || starts.some(start => name.startsWith(start));
}

// The lightningcss visitor that drops the selectors naming a class or an id the site doesn't use, the rules left without a selector, and the @keyframes of a name the site doesn't use or with a prefix, which every browser that reads the site does without; what :not() holds is not looked at, since an unused class there still matches
export function unusedRules(isUsed) {
    const canMatch = selector => selector.every(part => !['class', 'id'].includes(part.type) || isUsed(part.name));
    return {
        Rule: {
            keyframes(rule) {
                return isUsed(rule.value.name.value) && !rule.value.vendorPrefix.length ? rule : [];
            },
            style(rule) {
                const selectors = rule.value.selectors.filter(canMatch);
                return selectors.length ? { ...rule, value: { ...rule.value, selectors } } : [];
            }
        }
    };
}

// Minifies every stylesheet of css/ but the vendored *.min.css, those of TRIMMED aside, which lose their unused rules; no browser targets, so lightningcss neither adds nor drops a prefix or a fallback, and a stylesheet it can't read stops the build
export function minifyCss(dir) {
    const folder = path.join(dir, 'css');
    const files = fs.readdirSync(folder).filter(name => name.endsWith('.css') && (TRIMMED.has(name) || !name.endsWith('.min.css')));
    let before = 0;
    let after = 0;
    for (const name of files) {
        const file = path.join(folder, name);
        const source = fs.readFileSync(file);
        // Trimmed on a first pass, so the second one joins the rules left side by side and drops the empty @media
        const trimmed = TRIMMED.has(name) ? transform({ filename: name, code: source, visitor: unusedRules(usedNames(dir)) }).code : source;
        const { code } = transform({ filename: name, code: trimmed, minify: true });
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
