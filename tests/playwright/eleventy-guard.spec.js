// assertSafeBuild() of .eleventy.js, which stops an in-place build (the compiled pages moved over their sources) outside Netlify and the CI: tested on fake environments, then on a real npx eleventy, which must fail before writing anything
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { assertSafeBuild } = require('../../.eleventy');

const root = path.join(__dirname, '..', '..');

test.describe('eleventy-guard', () => {
    test('lets the preview build, Netlify (CONTEXT) and the CI jobs (CI) through', () => {
        for (const env of [{ ELEVENTY_PREVIEW: '1' }, { CONTEXT: 'production' }, { CONTEXT: 'deploy-preview' }, { CI: 'true' }, { CONTEXT: 'production', CI: 'true' }]) {
            expect(() => assertSafeBuild(env)).not.toThrow();
        }
    });

    test('stops an in-place build on a working copy, an empty ELEVENTY_PREVIEW included', () => {
        for (const env of [{}, { ELEVENTY_PREVIEW: '' }, { CONTEXT: '', CI: '' }]) {
            expect(() => assertSafeBuild(env)).toThrow(/^npx eleventy builds in place over the sources: use ELEVENTY_PREVIEW=1 npx eleventy or npm run dev$/);
        }
    });

    test('a plain npx eleventy on a working copy fails before compiling a page', () => {
        const env = { ...process.env };
        for (const name of ['ELEVENTY_PREVIEW', 'CONTEXT', 'CI']) delete env[name];
        const run = spawnSync(process.execPath, [path.join(root, 'node_modules', '@11ty', 'eleventy', 'cmd.cjs'), '--dryrun'], { cwd: root, env, encoding: 'utf8' });
        expect(run.status).not.toBe(0);
        expect(run.stdout + run.stderr).toContain('npx eleventy builds in place over the sources');
        expect(run.stdout + run.stderr).not.toContain('Writing');
    });
});
