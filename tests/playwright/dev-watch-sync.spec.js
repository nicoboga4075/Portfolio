// The --sync options of dev-watch.js: the mode picked (section by default, percent, pixel), the browser-sync options of each one (clicks and page mirrored, never the forms), and for section the place sent by one browser and the offset it gives in another layout; tested without starting anything.
const { test, expect } = require('@playwright/test');
const vm = require('node:vm');
const { syncModeFor, syncOptionsFor, sectionAt, scrollTargetFor } = require('../../dev-watch');

const argv = (...args) => ['node', 'dev-watch.js', ...args];

test('without --sync, nothing is mirrored', () => {
    expect(syncModeFor(argv())).toBeNull();
    expect(syncOptionsFor(argv('--once'))).toEqual({ ghostMode: false });
});

test('--sync lines up the sections by default, --sync=percent and --sync=pixel the page, and any other value stops', () => {
    expect(syncModeFor(argv('--sync'))).toBe('section');
    expect(syncModeFor(argv('--sync=section'))).toBe('section');
    expect(syncModeFor(argv('--sync=percent'))).toBe('percent');
    expect(syncModeFor(argv('--adb', '--sync=pixel'))).toBe('pixel');
    expect(() => syncModeFor(argv('--sync=lines'))).toThrow('Unknown --sync=lines: use --sync, --sync=section, --sync=percent, --sync=pixel');
});

test('percent and pixel keep the scroll of browser-sync, proportional or not, with the clicks and the page and never the forms', () => {
    const ghostMode = { clicks: true, scroll: true, location: true, forms: false };
    expect(syncOptionsFor(argv('--sync=percent'))).toEqual({ ghostMode, scrollProportionally: true });
    expect(syncOptionsFor(argv('--sync=pixel'))).toEqual({ ghostMode, scrollProportionally: false });
});

test('section turns the scroll of browser-sync off, relays scroll:section and adds its script to the client of browser-sync', () => {
    const options = syncOptionsFor(argv('--sync'));
    expect(options.ghostMode).toEqual({ clicks: true, scroll: false, location: true, forms: false });
    expect(options.clientEvents).toEqual(expect.arrayContaining(['click', 'scroll:section']));
    const script = options.plugins[0].hooks['client:js'];
    expect(script).toContain('function syncScrollBySection');
    expect(script).toContain('function sectionAt');
    expect(script).toContain('function scrollTargetFor');
    // The script parses as it is sent to the browser
    expect(() => new vm.Script(script)).not.toThrow();
});

// The same three sections in the layout of a computer and of a phone, where they are longer
const computer = [{ id: 'home', top: 0, height: 800 }, { id: 'about', top: 800, height: 600 }, { id: 'contact', top: 1400, height: 400 }];
const phone = [{ id: 'home', top: 0, height: 700 }, { id: 'about', top: 700, height: 1500 }, { id: 'contact', top: 2200, height: 900 }];

test('section: the place is the section at the top of the viewport and the share of it scrolled past', () => {
    expect(sectionAt(computer, 0, 1000)).toEqual({ id: 'home', ratio: 0 });
    expect(sectionAt(computer, 950, 1000 + 500)).toEqual({ id: 'about', ratio: 0.25 });
});

test('section: the same place lands at the same share of the same section in the other layout', () => {
    expect(scrollTargetFor(sectionAt(computer, 950, 1500), phone, 2500)).toBe(700 + 375);
});

test('section: at the very bottom, or above the first section, the share of the whole page', () => {
    expect(sectionAt(computer, 1000, 1000)).toEqual({ id: null, ratio: 1 });
    expect(scrollTargetFor({ id: null, ratio: 1 }, phone, 2500)).toBe(2500);
    expect(sectionAt([{ id: 'about', top: 300, height: 100 }], 150, 600)).toEqual({ id: null, ratio: 0.25 });
    expect(sectionAt([], 0, 0)).toEqual({ id: null, ratio: 0 });
});

test('section: a section missing on this page falls back on the share of the page, and an empty section counts from its top', () => {
    expect(scrollTargetFor({ id: 'blog', ratio: 0.5 }, phone, 2500)).toBe(1250);
    expect(sectionAt([{ id: 'empty', top: 0, height: 0 }], 0, 500)).toEqual({ id: 'empty', ratio: 0 });
});
