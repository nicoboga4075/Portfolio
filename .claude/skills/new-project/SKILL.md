---
name: new-project
description: Adds a project to the portfolio - its card in _data/projects.json with what its Explore button opens, and for a project with its own page the two pages in projects/, the redirects and the Lighthouse audits - then checks the wiring with npm run check:content and lints. Use it when the user asks to add, create or showcase a project, a realisation or a case study.
metadata:
  category: Code Scaffolding & Templates
---

# New project

A project is a card in the home page's Projects section. Its **Explore** button opens one of three things:

- its own page, `/en/<slug>` (the usual case: `projects/<slug>_en.html` and `_fr.html`);
- an article of the blog, `blog#<article-slug>`;
- an external URL.

The card says itself what its Explore button opens, in its `explore`: the exploreHref filter of .eleventy.js turns it into the button's href in _includes/index-projects.html at build time. Follow every step.

## 1. Gather

Ask for what is missing, in one message:

- the **title** (HTML allowed: the client's name in `<i>`), a short **badge** (main technology: `C#`, `HTML/CSS/JS`), the **technologies**, one chip each: `{ "key", "label", "detail" }`, `key` its official logo (`images/skills/pictures/<key>.png`: the image of its hard skill, or one added from Wikimedia Commons or the vendor, credited with its licence on the terms pages), or, without one, an `icon` of the icon font instead, `detail` a framework or a version shown between brackets (`.NET Core`);
- the **type**, the kind of project shown in the bubble of the top right corner with its icon (`typeIcons` of `_includes/index-projects.html`): `school`, `internship` or `permanent`, named in `types` of each language;
- the **date**, the period of the project (development and maintenance) in English and in French, as on LinkedIn, shown between brackets after the duration that ends the context: `"November 2022 - May 2024"` / `"novembre 2022 - mai 2024"` (French months in lower case);
- the **context** in English and in French, in the existing shape: `"<Contract> at <i>Company</i> | <how> | <duration>"` / `"<Contrat> chez <i>Entreprise</i> | <comment> | <durée>"`;
- a one-line **description** in both languages, and optionally a **note** (shown under it);
- where Explore goes (own page, article or URL), and for an own page: the **slug** (lowercase, `_` or `-`, no accent) and its **content** in both languages;
- the **position** among the cards (default: last, as the cards run from the oldest project to the newest);
- the **card picture** (`images/projects/thumbnails/<card id>.avif`) and, if any, a **video** with its subtitles.

Don't invent the project's content: write only what the user gave or asked for.

## 2. The card and its target

- `_data/projects.json` `cards`: `{ "id": "<card image name>", "explore": "<target>", "title": "...", "type": "school" | "internship" | "permanent", "badge": "...", "context": { "en", "fr" }, "date": { "en", "fr" }, "description": { "en", "fr" }, "technologies": [{ "key", "label", "detail" }] }`, plus `"heading": { "en", "fr" }` when the title differs per language, `"note": { "en", "fr" }` if any.
- `explore`, the target: `<slug>` (its own page, `/<lang>/<slug>`), `blog#<article-slug>` or `https://...` (an `http://` one goes to the 404 page).

Keep each file's formatting: edit, don't rewrite the file.

## 3. The pages (own page only)

`projects/<slug>_en.html` and `projects/<slug>_fr.html`, same structure in both:

```html
---
permalink: "projects/<slug>_en.html"
title: "<title without HTML>"
description: "<the one-line description of the card in that language, without HTML: the meta description, og:description and the JSON-LD use it>"
---
<article>
    <div class="read-title">
        <h1>🖥️ <title></h1>
        {% include "dark-mode.html" %}
        {% include "language-switcher.html" %}
    </div>
    <p><strong><one sentence: what, for whom, how long, with whom></strong> ...</p>
    <h2>📝 Presentation</h2>
    <p>...</p>
    <h2>🛠️ Technologies used</h2>
    <ul>
        <li><strong>...</strong></li>
    </ul>
    <h2>🗂️ Application structure</h2>
    <ul>
        <li>🏠 <strong>...</strong>: ...</li>
    </ul>
    <h2>📈 Usage</h2>
    <p>...</p>
</article>
<a id="index">Go back to the homepage</a>
```

- French page: `permalink: "projects/<slug>_fr.html"`, headings `📝 Présentation`, `🛠️ Technologies utilisées`, `🗂️ Structure de l’application`, `📈 Utilisation`, and `<a id="index">Retour à l'accueil</a>`.
- A video goes right after the title block, as in `projects/ebatisoft_en.html`: `<div class="video-wrapper"><video controls preload="none" poster="images/projects/pictures/<page>.webp">` with its `<source>` in `videos/` and one `<track>` per language in `videos/vtt/`. The poster is the first frame of the video, 1280px wide (`ffmpeg -i videos/<video>.mp4 -frames:v 1 -vf scale=1280:-2 -c:v libwebp -quality 80 images/projects/pictures/<page>.webp`): the page shows it at once and loads the video only on play, instead of fetching the MP4 for its first frame (the LCP of the page).
- A client's copyright line ends the article: `<hr>` then `<p>©Company 2024</p>`.

## 4. Routes, redirects, audits

- Run `npm run gen:redirects`: it reads the projects with a page of their own from the `explore` of the cards (`projects/resolve-projects.js`) and writes `/en/<slug>` and `/fr/<slug>` into `_redirects`.
- Add two Lighthouse audits to `netlify.toml`, like the others: `url = "https://nicoboga.netlify.app"` with `path = "en/<slug>"`, and the same with `fr/<slug>`.
- Put the card picture at `images/projects/thumbnails/<card id>.avif`. Ask the user for the file; don't create a placeholder.
- The "Delivered projects" counter is `projectsCount` in `config.profile` of `package.json`: ask before changing it.

## 5. Check

1. `npm run check:content` (the check-content skill): no error. Read the "project card n → target" lines: the new card must open the new target, and the cards after it must still open theirs.
2. `npm run lint`: no error, no warning.
3. A project page has the one-line description of its card in its own `description` (the meta, `og:description` and the JSON-LD use it): keep the two in step when one changes. It gets a `CreativeWork` JSON-LD built by `.eleventy.js`, named after its `title`: after `ELEVENTY_PREVIEW=1 npx eleventy` (never a plain `npx eleventy`), `.eleventy/projects/<slug>_<lang>.html` has it with the project name and `/<lang>/<slug>`. Projects have no feed. Every card (with or without its own page) is in `api/projects.json`, with the URL its Explore button opens.
4. Show it with `npm run dev`: the card on `/en` and `/fr`, its Explore button, and `/en/<slug>`, `/fr/<slug>`.

A colour or a new style rule also needs `npm run contrast:quick`, but only when the user asks for it.
