/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/helpers.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { loadApp, cleanUp, scriptFor } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

describe('the metas of base.njk', () => {
    test('reads the JSON of a meta, or the fallback when the page lacks it or its content', () => {
        const app = loadApp();
        expect(app.appMetaJson('articles', null)).toEqual(app.appArticles);
        expect(app.appMetaJson('missing', [])).toEqual([]);
        document.head.insertAdjacentHTML('beforeend', '<meta name="empty" content=""><meta name="broken" content="{oops">');
        expect(app.appMetaJson('empty', {})).toEqual({});
        expect(app.appMetaJson('broken', [])).toEqual([]);
    });
});

describe('loading scripts', () => {
    test('loadScript resolves on load, and removes the script and rejects on error', async () => {
        const app = loadApp();
        const ok = app.loadScript('js/a.js');
        scriptFor('js/a.js').onload();
        await expect(ok).resolves.toBeUndefined();
        const failed = app.loadScript('js/b.js');
        scriptFor('js/b.js').onerror();
        await expect(failed).rejects.toThrow('Failed to load js/b.js');
        expect(scriptFor('js/b.js')).toBeUndefined();
    });

    test('loadScriptOnce shares one load per address, and forgets a failed one so it can be retried', async () => {
        const app = loadApp();
        const first = app.loadScriptOnce('js/c.js');
        expect(app.loadScriptOnce('js/c.js')).toBe(first);
        scriptFor('js/c.js').onerror();
        await expect(first).rejects.toThrow();
        const retry = app.loadScriptOnce('js/c.js');
        expect(retry).not.toBe(first);
        scriptFor('js/c.js').onload();
        await expect(retry).resolves.toBeUndefined();
    });
});
