// The build the site gets from the preset of the Lighthouse plugin of netlify.toml (buildViewport of .eleventy.js), which the templates and the browser specs read: the preset is only ever desktop, which gives a desktop build; without it, the mobile audit the plugin runs by default, the build is a mobile one.
const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const { buildViewport } = require('../../.eleventy');

const lighthouse = settings => `[[context.production.plugins]]\n  package = "@netlify/plugin-lighthouse"\n\n  [context.production.plugins.inputs.settings]\n${settings}`;

test('the desktop preset gives a desktop build', () => {
    expect(buildViewport(lighthouse('    preset = "desktop"\n    locale = "en"\n'))).toBe('desktop');
});

test('no preset, the mobile audit of the plugin, gives a mobile build', () => {
    expect(buildViewport(lighthouse('    locale = "en"\n'))).toBe('mobile');
});

test('no Lighthouse plugin or no production context gives a mobile build', () => {
    expect(buildViewport('[[context.production.plugins]]\n  package = "@netlify/plugin-other"\n')).toBe('mobile');
    expect(buildViewport('[build]\n  publish = "."\n')).toBe('mobile');
});

test('the netlify.toml of the repository has the desktop preset: it audits on desktop and gives a desktop build', () => {
    expect(fs.readFileSync(path.join(__dirname, '..', '..', 'netlify.toml'), 'utf8')).toMatch(/^\s*preset = "desktop"$/m);
    expect(buildViewport()).toBe('desktop');
});
