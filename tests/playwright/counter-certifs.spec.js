const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { renderCounter } = require('./render');
const { italicNames } = require('../../.eleventy');

const root = path.join(__dirname, '..', '..');
const counter = require(path.join(root, '_data', 'counter.json'));
const resume = require(path.join(root, '_data', 'resume.json'));
const { profile } = require(path.join(root, 'package.json')).config;

const render = renderCounter;

const escapeHtml = text => text.replaceAll("'", '&#39;');

// The buttons of a filter, [key, label, number] each, from the most items to the fewest, a tie in the order of the data (a stable sort)
// The icon of a filter button: a class of the icon font, or an emoji
const iconOf = icon => (icon.startsWith('icon-') ? `<i class="${icon}" aria-hidden="true"></i>` : `<span class="filter-emoji" aria-hidden="true">${icon}</span>`);
const byCount = (groups, icons) => groups.toSorted((a, b) => b[2] - a[2]).map(([key, label, number]) => `<button type="button" data-filter="${key}" aria-pressed="false">${iconOf(icons[key])}${label} (${number})</button>`).join('');

test.describe('counters that turn over', () => {
    test('lists as many certifications as the count shows, each certificate a public file and each logo an image', () => {
        expect(counter.certifList).toHaveLength(profile.certifsCount);
        for (const certif of counter.certifList) {
            expect(certif.href).toMatch(/^\/docs\/public\//);
            expect(fs.existsSync(path.join(root, decodeURIComponent(certif.href)))).toBe(true);
            expect(fs.existsSync(path.join(root, 'images', 'certificates', `${certif.logo}.png`))).toBe(true);
        }
    });

    test('lists the work experiences of the count: the permanent jobs and internships of the resume, each logo an image', () => {
        const shown = resume.experiences.filter(experience => experience.type !== 'other');
        expect(shown).toHaveLength(profile.experiencesCount);
        for (const { logo, group } of shown) for (const name of [logo, group?.logo ?? logo]) expect(fs.existsSync(path.join(root, 'images', 'companies', `${name}.png`))).toBe(true);
    });

    for (const lang of ['en', 'fr']) {
        test(`turns the work experiences count over to each company, its contracts and its years on the ${lang} page`, () => {
            const html = render(lang);
            expect(html).toContain(`aria-label="${escapeHtml(counter[lang].experiencesToggle)}" data-icons="icon-question-circle icon-close">`);
            const [, list] = html.match(/<ul class="counter-list counter-list-grid">(.*?)<\/ul>/);
            const items = [...list.matchAll(/<li data-filter="[^"]+"><span class="counter-company"><img src="images\/companies\/([^"]+)\.png" alt="" width="16" height="16" loading="lazy" class="counter-logo"><a href="([^"]+)"[^>]*>([^<]+)<\/a>(?:<img [^>]+>)?<\/span><span class="counter-details">· <i class="[^"]+ counter-role" data-bs-toggle="tooltip" data-container="body" data-boundary="window" title="[^"]+" aria-hidden="true"><\/i><span class="sr-only">([^<]+)<\/span> · ([^<]+)<\/span><\/li>/g)].map(match => match.slice(1));
            const shown = resume.experiences.filter(experience => experience.type !== 'other');
            expect(items.map(([logo]) => logo)).toEqual(shown.map(experience => experience.logo));
            expect(items.map(([, , company]) => company)).toEqual(shown.map(experience => experience.company.split(' (')[0]));
            // Each company, then its role (the icon of the experience, named for screen readers) and its years, its contracts left to the filter
            expect(items.map(([, , , role]) => role)).toEqual(shown.map(experience => experience.title[lang].replaceAll('&', '&amp;')));
            for (const [, , , , years] of items) expect(years).toMatch(/^\d{4}(–\d{4})?$/);
            // A job started in December counts from the next year: ChapsVision (December 2025 - August 2026) and Astek (December 2024 - August 2025)
            expect(items.find(([, , company]) => company === 'ChapsVision')[4]).toBe('2026');
            expect(items.find(([, , company]) => company === 'Astek')[4]).toBe('2025');
            // The logo of the group of a company, named by its alt text, after the company
            for (const { group } of shown.filter(experience => experience.group)) expect(list).toContain(`</a><img src="images/companies/${group.logo}.png" alt="${group.name}" data-bs-toggle="tooltip" data-container="body" data-boundary="window" title="${group.name}" width="16" height="16" loading="lazy" class="counter-logo"></span>`);
            // The job held today has no year of end, and its group in brackets is left out
            expect(items.find(([, , company]) => company === 'Flaminem')[4]).toMatch(/^2027/);
            // Above the list, the filter of the contracts with the number of experiences of each, a job of two contracts in both; each item names its contracts
            const types = experience => [experience.type].flat();
            const filter = `<fieldset class="counter-filter"><legend class="sr-only">${escapeHtml(counter[lang].experiencesFilterLabel)}</legend><button type="button" data-filter="" aria-pressed="true">${iconOf(counter.experienceFilterIcons.all)}${counter[lang].filterAll} (${shown.length})</button>${byCount(counter[lang].experiencesFilter.map(key => [key, resume[lang].types[key], shown.filter(experience => types(experience).includes(key)).length]), counter.experienceFilterIcons)}</fieldset>`;
            expect(html).toContain(`${filter}<ul class="counter-list counter-list-grid">`);
            for (const experience of shown) expect(html).toContain(`<i class="${experience.icon} counter-role" data-bs-toggle="tooltip" data-container="body" data-boundary="window" title="${experience.title[lang].replaceAll('&', '&amp;')}" aria-hidden="true"></i>`);
            expect([...list.matchAll(/<li data-filter="([^"]+)">/g)].map(match => match[1])).toEqual(shown.map(experience => types(experience).join(' ')));
        });
    }

    for (const lang of ['en', 'fr']) {
        test(`turns the count over from its question mark to the list of certifications on the ${lang} page`, () => {
            const html = render(lang);
            expect(html).toContain(`<button type="button" class="soft-card-toggle" aria-expanded="false" aria-label="${escapeHtml(counter[lang].certifsToggle)}" data-icons="icon-question-circle icon-close"><i class="icon-question-circle" aria-hidden="true"></i></button>`);
            expect(html).toContain(`<strong id="certifs-count" class="number" data-number="${profile.certifsCount}">0</strong>`);
            // The spaces between the name, its issuer and its details are gone with the whitespace render() collapses between tags
            const level = certif => (certif.level ? `<button type="button" class="counter-level" data-bs-toggle="tooltip" data-container="body" data-boundary="window" title="${escapeHtml(certif.levelTip[lang])}">${certif.level[lang]}</button> · ` : '');
            const items = counter.certifList.map(certif => `<li data-filter="${certif.category}"><img src="images/certificates/${certif.logo}.png" alt="" width="16" height="16" loading="lazy" class="counter-logo"><a href="${certif.href}" target="_blank" rel="noopener">${certif.name[lang]}</a><span class="counter-by">[${certif.by}]</span><span class="counter-details">${certif.score ? `${certif.score} · ` : ''}${level(certif)}${certif.date}</span></li>`).join('');
            // Above the list, a filter of the subjects with the number of certifications of each
            const filter = `<fieldset class="counter-filter"><legend class="sr-only">${escapeHtml(counter[lang].certifsFilterLabel)}</legend><button type="button" data-filter="" aria-pressed="true">${iconOf(counter.certifFilterIcons.all)}${counter[lang].filterAll} (${counter.certifList.length})</button>${byCount(Object.entries(counter[lang].certifCategories).map(([key, label]) => [key, label, counter.certifList.filter(certif => certif.category === key).length]), counter.certifFilterIcons)}</fieldset>`;
            expect(html).toContain(`<div class="soft-card-face soft-card-back" aria-hidden="true" inert>${filter}<ul class="counter-list">${items}</ul></div>`);
            for (const certif of counter.certifList) expect(counter[lang].certifCategories[certif.category]).toBeTruthy();
        });
    }

    test('shows a flag for each visited country of the count, each flag an image and each continent named in every language', () => {
        expect(counter.countryList).toHaveLength(profile.countriesCount);
        for (const country of counter.countryList) {
            expect(fs.existsSync(path.join(root, 'images', 'flags', `${country.flag}.svg`))).toBe(true);
            for (const lang of ['en', 'fr']) expect(counter[lang].continents[country.continent]).toBeTruthy();
        }
    });

    for (const lang of ['en', 'fr']) {
        test(`turns the visited countries count over to the flags only, under a filter of their continents, on the ${lang} page`, () => {
            const html = render(lang);
            const filter = `<fieldset class="counter-filter counter-filter-grid"><legend class="sr-only">${escapeHtml(counter[lang].continentsLabel)}</legend><button type="button" data-filter="" aria-pressed="true">${iconOf(counter.continentFilterIcons.all)}${counter[lang].filterAll} (${counter.countryList.length})</button>${byCount(Object.entries(counter[lang].continents).map(([key, label]) => [key, label, counter.countryList.filter(country => country.continent === key).length]), counter.continentFilterIcons)}</fieldset>`;
            const flags = counter.countryList.map(country => `<li data-filter="${country.continent}"><img src="images/flags/${country.flag}.svg" alt="${escapeHtml(country.name[lang])}" data-bs-toggle="tooltip" data-container="body" data-boundary="window" title="${escapeHtml(country.name[lang])}" width="24" height="16" loading="lazy"></li>`).join('');
            expect(html).toContain(`aria-label="${escapeHtml(counter[lang].countriesToggle)}" data-icons="icon-question-circle icon-close">`);
            expect(html).toContain(`<div class="soft-card-face soft-card-back" aria-hidden="true" inert>${filter}<ul class="counter-flags">${flags}</ul></div>`);
        });
    }

    for (const lang of ['en', 'fr']) {
        test(`turns the delivered projects count over to where they were delivered, one line each after a logo or an icon, on the ${lang} page`, () => {
            const html = render(lang);
            const items = counter.projectList.map(item => `<li>${item.logo ? `<img src="images/companies/${item.logo}.png" alt="" width="16" height="16" loading="lazy" class="counter-logo">` : `<i class="${item.icon} counter-logo-icon" aria-hidden="true"></i>`} ${italicNames(item.label[lang])}</li>`).join('');
            expect(html).toContain(`aria-label="${escapeHtml(counter[lang].projectsToggle)}" data-icons="icon-question-circle icon-close">`);
            expect(html).toContain(`<div class="soft-card-face soft-card-back" aria-hidden="true" inert><ul class="counter-list">${items}</ul></div>`);
            for (const item of counter.projectList) if (item.logo) expect(fs.existsSync(path.join(root, 'images', 'companies', `${item.logo}.png`))).toBe(true);
        });
    }
});
