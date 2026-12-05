// The legal notice of the terms pages names both hosts, Netlify and the Azure copy of the site at config.azure.url of package.json, and the privacy policy lists Microsoft (Azure) among the services and the companies outside the European Union, in English and French
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const azureUrl = require('../../package.json').config.azure.url;
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test.describe('legal hosting', () => {
    for (const lang of ['en', 'fr']) {
        test(`the ${lang} terms page names Netlify and the Azure copy with its address read from package.json`, () => {
            const html = read(`terms_${lang}.html`);
            expect(html).toContain('Netlify, Inc.');
            expect(html).toContain('<a href="{{ azureUrl }}" target="_blank" rel="noopener">{{ azureUrl | replace("https://", "") }}</a>');
            expect(html).toContain('Microsoft Ireland Operations Limited, One Microsoft Place, South County Business Park, Leopardstown, Dublin 18, D18 P521');
            expect(html).not.toContain(azureUrl);
        });

        test(`the ${lang} privacy policy lists Microsoft (Azure) and counts it outside the European Union`, () => {
            const html = read(`policy_${lang}.html`);
            expect(html).toMatch(/<li>Microsoft \(Azure\) ?: [^<]*Azure Static Web Apps[^<]*Azure Blob Storage/);
            expect(html).toContain('Netlify, Microsoft, Google, Calendly, Supabase');
        });
    }

    test('the Eleventy config hands config.azure.url to the templates', () => {
        expect(read('.eleventy.js')).toContain('eleventyConfig.addGlobalData("azureUrl", pkg.config.azure.url);');
        expect(azureUrl).toMatch(/^https:\/\/[\w-]+\.\d+\.azurestaticapps\.net$/);
    });
});
