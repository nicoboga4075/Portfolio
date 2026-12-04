// The HTML transform of .eleventy.js, run on every rendered page: tested without a browser, since html-minifier-next is an ES module only, which Jest cannot import without --experimental-vm-modules
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { minifierRuns, formatHtml } = require('../../.eleventy');

const root = path.join(__dirname, '..', '..');
const page = '<!DOCTYPE html>\n<html lang="en">\n<head><title>Home</title></head>\n<body>\n<!-- A note for developers -->\n<nav>\n    <a href="#about">About</a> <a href="https://example.com" target="_blank" rel="noopener">Link</a>\n</nav>\n</body>\n</html>\n';
// The construct of _includes/index-resume.html that broke netlify-plugin-minify-html: a {% if %} between two attributes, holding a quote and a slash
const partial = `<a href="{{ line.href }}"{% if line.href.startsWith('https://') %} target="_blank" rel="noopener"{% endif %}>{{ line.label }}</a>`;

test.describe('format-html', () => {
    test('runs the minifier from the Node version its package.json asks for, so on the Node of .nvmrc and not on the Node 20 job of the CI build', () => {
        expect(minifierRuns('22.13.0', '>=22.13')).toBe(true);
        expect(minifierRuns('22.23.4', '>=22.13')).toBe(true);
        expect(minifierRuns('24.0.0', '>=22.13')).toBe(true);
        expect(minifierRuns('22.12.0', '>=22.13')).toBe(false);
        expect(minifierRuns('20.20.2', '>=22.13')).toBe(false);
        const nvmrc = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();
        expect(minifierRuns(nvmrc)).toBe(true);
    });

    test('minifies a rendered page: comments dropped, whitespace and attributes kept', async () => {
        const html = await formatHtml(page, 'index_en.html', true);
        expect(html).not.toContain('<!--');
        expect(html).not.toContain('A note for developers');
        expect(html).toContain('<a href="#about">About</a> <a href="https://example.com" target="_blank" rel="noopener">Link</a>');
        expect(html).toContain('\n');
    });

    test('keeps the page as rendered on a Node the minifier does not run on', async () => {
        expect(await formatHtml(page, 'index_en.html', false)).toBe(page);
    });

    test('leaves a file that is not a page untouched', async () => {
        expect(await formatHtml('<!-- kept -->', 'sitemap.xml', true)).toBe('<!-- kept -->');
        expect(await formatHtml('<!-- kept -->', false, true)).toBe('<!-- kept -->');
    });

    test('fails the build on a page the minifier cannot parse, naming the page', async () => {
        await expect(formatHtml(partial, 'resume.html', true)).rejects.toThrow(/^Minify failed on resume\.html: /);
    });

    test('minifies on every build: npm run dev builds the same preview as the tests, and Prettier is gone', () => {
        const devWatch = fs.readFileSync(path.join(root, 'dev-watch.js'), 'utf8');
        expect(devWatch).toContain("const previewEnv = { ELEVENTY_PREVIEW: '1' };");
        expect(devWatch).toContain('runStep(eleventyCli, [], previewEnv)');
        expect(devWatch).toContain("run(eleventyCli, ['--watch', '--incremental'], previewEnv, 'pipe')");
        expect(devWatch).not.toMatch(/eleventyCli, [^\n]*\{ ELEVENTY_PREVIEW/);
        expect(devWatch).not.toContain('ELEVENTY_DEV');
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
        expect(pkg.devDependencies.prettier).toBeUndefined();
    });

    test('is the transform of the Eleventy config, and netlify.toml no longer minifies every *.html of the publish folder', () => {
        const config = fs.readFileSync(path.join(root, '.eleventy.js'), 'utf8');
        expect(config).toContain('eleventyConfig.addTransform("minify-html", (content, outputPath) => formatHtml(content, outputPath));');
        expect(config).not.toContain('prettier');
        expect(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8')).not.toMatch(/^\s*package = "netlify-plugin-minify-html"/m);
    });
});
