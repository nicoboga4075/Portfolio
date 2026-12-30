// html-validate on every built page (.eleventy/), which npm run lint:html misses since it only checks the sources: no control left as a div or span with a role (prefer-native-element) no aria-label on an element that can't carry one (aria-label-misuse), see #442, and no id given twice in a page (no-dup-id), which two includes can each give once.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { HtmlValidate, StaticConfigLoader } = require('html-validate');

const out = path.join(__dirname, '..', '..', '.eleventy');
const rules = ['prefer-native-element', 'aria-label-misuse', 'no-dup-id'];
const validator = new HtmlValidate(new StaticConfigLoader({ root: true, extends: [], rules: Object.fromEntries(rules.map(rule => [rule, 'error'])) }));

// Every built page, the vendored and generated folders apart
function pages(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) return ['node_modules', 'docs', 'api', 'feed', 'android'].includes(entry.name) ? [] : pages(file);
        return entry.name.endsWith('.html') ? [file] : [];
    });
}

test(`the built pages break neither ${rules.join(' nor ')}`, async () => {
    const files = pages(out);
    expect(files.length).toBeGreaterThan(0);
    const problems = [];
    for (const file of files) {
        const report = await validator.validateFile(file);
        for (const result of report.results) {
            for (const message of result.messages) problems.push(`${path.relative(out, file)}:${message.line} ${message.ruleId} ${message.message}`);
        }
    }
    expect(problems).toEqual([]);
});
