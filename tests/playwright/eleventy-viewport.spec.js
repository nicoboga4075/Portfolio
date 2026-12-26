// The build the site gets from the preset of the Lighthouse plugin of netlify.toml (buildViewport of .eleventy.js), which the templates and the browser specs read: desktop with the preset, mobile without it, as the plugin audits.
const { test, expect } = require('@playwright/test');
const { buildViewport } = require('../../.eleventy');

const lighthouse = settings => `[[context.production.plugins]]\n  package = "@netlify/plugin-lighthouse"\n\n  [context.production.plugins.inputs.settings]\n${settings}`;

test('a desktop preset gives a desktop build', () => {
    expect(buildViewport(lighthouse('    preset = "desktop"\n    locale = "en"\n'))).toBe('desktop');
});

test('no preset gives a mobile build, the audit the plugin runs by default', () => {
    expect(buildViewport(lighthouse('    locale = "en"\n'))).toBe('mobile');
});

test('no Lighthouse plugin, or no production context, gives a mobile build', () => {
    expect(buildViewport('[[context.production.plugins]]\n  package = "@netlify/plugin-other"\n')).toBe('mobile');
    expect(buildViewport('[build]\n  publish = "."\n')).toBe('mobile');
});

test('the netlify.toml of the repository is read when no text is given', () => {
    expect(['desktop', 'mobile']).toContain(buildViewport());
});
