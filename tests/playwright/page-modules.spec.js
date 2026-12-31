// The ES modules of js/app.js: every file of js/modules/ is imported, and head-scripts.html preloads those of the start-up, never the ones loaded on demand.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { pageModules } = require('../../.eleventy');
const { renderInclude } = require('./render');

const folder = path.join(__dirname, '..', '..', 'js', 'modules');
const files = fs.readdirSync(folder).filter(file => file.endsWith('.js') && !file.endsWith('.test.js')).map(file => `js/modules/${file}`);

test('js/app.js imports every module but the globe, loaded on demand', () => {
    expect(files.filter(file => !pageModules().includes(file))).toEqual(['js/modules/globe.js']);
});

test('head-scripts.html preloads each module, before js/app.js, itself after js/common.js', () => {
    const html = renderInclude('head-scripts.html', { pageModules: pageModules() });
    for (const file of pageModules()) {
        expect(html).toContain(`<link rel="modulepreload" href="${file}" fetchpriority="low">`);
    }
    expect(html).toContain('<script type="module" src="js/app.js" fetchpriority="low"></script>');
    expect(html.lastIndexOf('modulepreload')).toBeLessThan(html.indexOf('js/app.js'));
    expect(html.indexOf('js/common.js')).toBeLessThan(html.indexOf('js/app.js'));
});
