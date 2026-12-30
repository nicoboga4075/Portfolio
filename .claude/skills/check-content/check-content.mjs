#!/usr/bin/env node
// Checks that articles and projects are wired everywhere they must be: pages in every language, data entries in the same order, routes, images, Lighthouse audits.
// Usage: npm run check:content (exit 1 on an error; warnings are printed but don't fail)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const exists = file => fs.existsSync(path.join(ROOT, file));
const json = file => JSON.parse(read(file));
// The slugs of the pages of a folder, from its files in the default language (projects/<slug>_en.html)
const pageSlugs = folder => fs.readdirSync(path.join(ROOT, folder)).map(file => file.match(new RegExp(String.raw`^(.+)_${routes.defaultLang}\.html$`))?.[1]).filter(Boolean);

const routes = json('package.json').config;
const langs = Object.keys(routes.locales);
const articles = json('_data/articles.json');
const blog = json('_data/blog.json');
const cards = json('_data/projects.json').cards;
const toml = read('netlify.toml');
// What the Explore button of each card opens: its explore, a project slug, blog#<article> or an https address
const exploreTargets = cards.map(card => card.explore);

const errors = [];
const warnings = [];

// A page exists in every language and its front matter permalink points at itself.
function checkPages(folder, slug) {
    for (const lang of langs) {
        const file = `${folder}/${slug}_${lang}.html`;
        if (!exists(file)) {
            errors.push(`${file} is missing`);
        } else if (!read(file).includes(`permalink: "${file}"`)) {
            errors.push(`${file}: its front matter permalink must be "${file}"`);
        }
    }
}

// ---- Articles ----
for (const { slug } of articles) {
    checkPages('articles', slug);
}
for (const slug of pageSlugs('articles')) {
    if (!articles.some(a => a.slug === slug)) warnings.push(`articles/${slug}_${routes.defaultLang}.html has no entry in _data/articles.json: no blog card, no sitemap entry`);
}
// The blog section links card n to article n: both lists must line up.
if (blog.entries.length !== articles.length) {
    errors.push(`_data/blog.json has ${blog.entries.length} entries but _data/articles.json has ${articles.length}: the home page links blog card n to article n`);
}
blog.entries.forEach((entry, i) => {
    if (!exists(`images/blog/thumbnails/${entry.id}.avif`)) errors.push(`blog card "${entry.id}" has no images/blog/thumbnails/${entry.id}.avif`);
    if (articles[i]) warnings.push(`blog card ${i + 1} "${entry.title.en}" → article "${articles[i].slug}"`);
});
const dates = articles.map(a => a.date);
if (dates.some((d, i) => i && d > dates[i - 1])) {
    errors.push('_data/articles.json must be sorted newest first (the blog shows the first one as the most recent)');
}

// ---- Projects ----
cards.forEach((card, i) => {
    if (!card.explore) errors.push(`project card "${card.id}" has no explore: what its Explore button opens`);
    else if (card.explore.startsWith('http://')) errors.push(`project card "${card.id}" opens ${card.explore}: only https addresses are followed, http ones go to the 404 page`);
    warnings.push(`project card ${i + 1} "${card.title.replace(/<[^<>]+>/g, '')}" → ${card.explore ?? '(nothing)'}`);
});
for (const target of exploreTargets.filter(t => t?.startsWith('blog#'))) {
    if (!articles.some(a => a.slug === target.slice(5))) errors.push(`a project card opens "${target}", which is not an article`);
}
// The projects with a page of their own: the cards whose explore is a slug (projects/resolve-projects.js, as the build and gen-redirects.js read them)
const resolveProjects = createRequire(import.meta.url)(path.join(ROOT, 'projects', 'resolve-projects.js'))(cards);
for (const slug of pageSlugs('projects')) {
    if (!resolveProjects.includes(slug)) warnings.push(`projects/${slug}_${routes.defaultLang}.html is opened by no project card: no redirect, no sitemap entry`);
}
for (const slug of resolveProjects) {
    checkPages('projects', slug);
    for (const lang of langs) {
        if (!toml.includes(`path = "${lang}/${slug}"`)) warnings.push(`netlify.toml has no Lighthouse audit for ${lang}/${slug}`);
    }
}
for (const card of cards) {
    if (!exists(`images/projects/thumbnails/${card.id}.avif`)) errors.push(`project card "${card.id}" has no images/projects/thumbnails/${card.id}.avif`);
}

for (const w of new Set(warnings)) console.log(`  ${w}`);
// A page is checked from both its card and its route: report each problem once.
const unique = [...new Set(errors)];
if (unique.length) {
    console.error(`\n${unique.length} error(s):`);
    for (const e of unique) console.error(`  ✖ ${e}`);
    process.exit(1);
}
console.log(`\nArticles and projects are wired: ${articles.length} articles, ${cards.length} project cards.`);
