// Writes a copy of each built article compressed with the strongest brotli (<article>.html.br) next to it, which the article function sends as it is: the 372 definitions of the dev vocabulary weigh less than with the quick compression Netlify applies to the answer of a function
// The last step of the Netlify production build (CONTEXT=production), once nothing writes the pages any more; node compress-articles.mjs reports/<folder> runs it on a preview build moved there, for a check or a test
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { builtPages, commandLineFolder } from './inline-critical.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

export function compressArticles(dir) {
    const articles = builtPages(dir).filter(file => path.basename(path.dirname(file)) === 'articles');
    for (const file of articles) {
        const html = fs.readFileSync(file);
        fs.writeFileSync(`${file}.br`, brotliCompressSync(html, {
            params: {
                [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
                [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
                [constants.BROTLI_PARAM_SIZE_HINT]: html.length
            }
        }));
    }
    return articles.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const arg = process.argv[2];
    if (!arg && process.env.CONTEXT !== 'production') {
        console.warn('compress-articles: skipped, it runs on the Netlify production build only (or on the folder of reports/ given)');
    } else {
        console.warn(`compress-articles: ${compressArticles(arg ? commandLineFolder(arg) : ROOT)} articles compressed`);
    }
}
