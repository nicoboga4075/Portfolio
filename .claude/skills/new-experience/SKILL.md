---
name: new-experience
description: Adds a work experience, a personal experience, an education, a certification, a spoken language or a trip to the portfolio - its entry in _data/resume.json in English and French with its icon or logo, then asks which figures of config.profile in package.json to raise (permanent jobs, internships, experiences, years of activity, certifications, projects, visited countries) and the job search status, compares the entry with the CV on CVDesignR - then checks the translations and the links. Use it when the user asks to add, update or remove a job, a contract, an internship, a mission, a personal experience (volunteering, association, sport, side activity), a degree, a school, a certificate, a test score, an award, a spoken language (a new one or its level) or a country visited, or to update the resume, the CV or the counters of the home page, even if they don't say "experience".
argument-hint: "[pro|personal|education|certification|language|trip] [details]"
arguments: [kind]
metadata:
  category: Code Scaffolding & Templates
---

# New experience

The resume section of the home page (`_includes/index-resume.html`) reads `_data/resume.json`; the counters (`_includes/index-counter.html`), the about section, the skills chart and the presentation article read the figures of `config.profile` in `package.json`. The figures are set by hand and never counted from the entries: the user decides each one.

## Arguments

`/new-experience <kind> <details>`, for example `/new-experience pro Software Engineer at Acme, Paris, permanent, since March 2027` or `/new-experience trip Japan`.

- Kind: `$kind` (`pro` for a work experience, `personal`, `education`, `certification`, `language` or `trip`); when it is empty or another word, tell it from the details or ask.
- Everything typed: `$ARGUMENTS`. Take every field it gives, in the language it is written in, and translate it for the other language.

## 1. Gather

Ask only for what the arguments don't give, in one message, and don't invent any of it.

| Kind | Entry of `resume.json` | Fields |
|---|---|---|
| Work experience | `experiences` | `date` per language (`"December 2025 - August 2026"` / `"Décembre 2025 - Août 2026"`), `title` per language, `company`, `href` (one URL or one per language, optional), `city`, `type` (`permanent`, `internship` or `other`, or a list such as `["internship", "permanent"]` for a job that began as an internship, shown as one badge each), `sector` (tags: a string, or one text per language), `companyType` (a key of `companyTypes`), `companySize`, an `icon` (icomoon class `icon-*`) or a `svgId` (`images/icons/<svgId>.svg`), optionally `mission`, `missionCompany`, `missionHref` (a mission at a client), `details` (its missions, folded under a Learn more toggle (`moreToggle`, shown on hover or focus of the card): per language an object of sections shown in this order, each optional: `mission` or `field` (a one-sentence summary, field for a non-technical job), then the lists `responsibilities`, `skills` (for a non-technical job), `duties` (a plain Responsibilities list, for a side activity), `projects` and `training`, then `stack` (the tech stack, a sentence) and `results` (a sentence or a list), each line `{ "label": "Theme", "text": "detail" }` (with `href` to link the label, such as `#esh` for a project card or `/fr/blog#<slug>` for an article in the `articles` section) or a plain text, never HTML; labels in `detailSections`, a `<key>Alone` label right after its key, such as `missionAlone`, `projectsAlone`, `articlesAlone` or `resultsAlone`, used for a single sentence or a single line), optionally `skillIcons` (`[{ icon, label: { en, fr } }]`, icomoon classes, or `image` (the logo of a technology, `images/skills/pictures/<image>.png`) or `emoji` in place of `icon` when no icon fits, the skills shown as chips under the summary), and `current: true` for the job held today (its icon pulses on the timeline) |
| Personal experience | `experiences` | The fields of a work experience, the organisation (club, association, own activity) as `company`, `href` and `companyType` / `companySize` only if they apply; its `type` is `other`, or a new type of its own (`personal`, with its label in `en.types` and `fr.types`, such as `"Personal"` / `"Personnelle"`) when the user wants it told apart on the site: ask which |
| Education | `education` | `id` (its logo is `images/schools/<id>.avif`, round: the school logo on a white disc, ringed with its own colour when its background would show the blue of the icon), `date` (`"2020 - 2021"`), `title` per language, `school`, `href`, `place` (`"(City, CCC)"`), optionally `tip` per language (details of the education, shown in a tooltip from a question mark after its title) and `tipHref` (a page linked in that tooltip, labelled by `jobProfile`), `tipResults` per language (a second line of that tooltip, such as entrance exam results), `projects` (school projects folded under the same Learn more toggle, each `{ name, href (optional, its public repository, shown with a GitHub icon), problem: { en, fr } (the question it answers, in italics), desc: { en, fr }, techs: [...] }`; a team project says so in its `desc` without naming a teammate, and link only a repository of the user that is public and worth showing) |
| Certification, test, award | `awards` | `date` per language, `title` (one, or one per language), `score`, optionally `scoreTip` per language (the details of the score, shown in a tooltip from a question mark after it), `detail` (optional, one or per language), an `icon` or a `svgId`; the certificate itself in `docs/public/` if it is published, named like the others and well under 50 MB |
| Spoken language | `_data/languages.json` (not `resume.json`), shown in the Languages part of the resume section | `flag` (its image `images/flags/<cc>.svg`, 27 × 18, the country of the language), `countryAlt` per language (the country, the alt text of the flag), `name` per language (`"Spanish"` / `"Espagnol"`), `level` per language (`"Conversational"` / `"Conversationnel"`), `value` (0 to 100, the length of its bar), optionally `details`: a list of lines, each `{ text: { en, fr } }`, or `{ parts: { en: [...], fr: [...] } }` when it needs bold, italics or icons (`{ text }`, `{ highlight }` in bold, `{ term }` in italics, `{ icon, label }`, the same shape in both languages, never HTML), or for a test with its certificate `{ name, text, doc }` where only `name` (`TOEIC`) links to `doc` (the file name in `docs/public/`) and `text` (` 810/990 (2020)`, with its leading space) follows as plain text, shown in a tooltip from a question mark after its level, a CSS one that keeps its links clickable; placed by level, the strongest first. A test score of the language (TOEIC, EF SET...) goes in `awards` as a certification |
| Trip | none | No entry: only the figures (step 3) |

For a new job, also ask whether the previous one is still `current`, whether the job search status changes (`config.profile.openToWork`: `2` active, `1` listening or `0` hidden) and whether its city goes in `config.authorCities` (the cities the article search suggests).

## 2. Write the entry

- Same shape as its neighbours: a text shown in both languages is `{ "en": ..., "fr": ... }`, a name or a URL that doesn't change is one string. French months take a capital (`Août`), English text uses English punctuation.
- Place it by its start date, newest first, in `experiences` and `education`; in `awards`, next to the entries of its kind.
- A new `companyType` or `type` needs its label in `resume.json` `en.companyTypes` and `fr.companyTypes` (or `types`).
- A new icon: an `icon-*` class already used in the file, or a new `images/icons/<svgId>.svg` (or `images/schools/<id>.avif` for a school logo), added with the entry.
- Moving `current: true` to the new job removes it from the previous one.

## 3. Ask about the figures

Show the current figures of `config.profile` in `package.json`, then ask in one message, for each one, whether to raise it and by how much; never change one without the user's answer, and never deduce it from the entries.

| Figure | Shown as |
|---|---|
| `cdiCount` | Permanent jobs (presentation article) |
| `internshipsCount` | Internships (presentation article) |
| `experiencesCount` | "Work experiences" counter |
| `xp` | Years of activity (about section, skills chart, presentation article) |
| `certifsCount` | "Certifications" counter |
| `projectsCount` | "Delivered projects" counter |
| `countriesCount` | "Visited countries" counter: ask it for a trip, and for an experience or an education abroad |

Write the answers in `config.profile` of `package.json`.

## 4. CV and texts

- CVDesignR is the single source of truth of the CV: the user changes it there, in both languages, and the CV buttons of the site open its public pages (`config.cvLinks` of `package.json`, readable with curl). Read them and check that the entry gives the same dates, title, company, city and score; show the user any difference instead of choosing, and remind them when the CV lacks the new entry. Once the CV changed there, set its `updated` date in `config.cvLinks` ("Dernière modif." of "Mes CV" on CVDesignR): the home page shows it.
- `articles/presentation_en.html` and `_fr.html` tell the career: the figures update by themselves, but a new job may call for a sentence there; ask before writing one, in both languages.

## 5. Check

```
npm run check:translation
npm run check:links
```

`check:translation` checks the new entry has every text in every language, `check:links` (only if a URL was added) its links. Then look at the resume section and the counters of `/en` and `/fr` (`run-portfolio` skill) when the entry has a new icon or logo.
