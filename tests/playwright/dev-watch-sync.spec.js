// ghostModeFor() of dev-watch.js: browser-sync mirrors the clicks, the scroll and the page between the open browsers only with --sync, never the forms; tested without starting anything.
const { test, expect } = require('@playwright/test');
const { ghostModeFor } = require('../../dev-watch');

test('without --sync, nothing is mirrored', () => {
    expect(ghostModeFor(['node', 'dev-watch.js'])).toBe(false);
    expect(ghostModeFor(['node', 'dev-watch.js', '--once'])).toBe(false);
});

test('with --sync, the clicks, the scroll and the page are mirrored, the forms never', () => {
    expect(ghostModeFor(['node', 'dev-watch.js', '--sync'])).toEqual({ clicks: true, scroll: true, location: true, forms: false });
});
