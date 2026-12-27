---
paths:
  - "js/**/*.js"
  - "service-worker.js"
---

# Site JavaScript

- The scripts of `js/` are classic browser scripts, not ES modules: no `import` or `export`. `js/common.js` loads first, then `js/app.js` (home and blog) or `js/standalone.js` (policy, terms, coaching, 404, articles, projects).
- A helper used by both `app.js` and `standalone.js` goes in `common.js`, and its name goes in the `globals` block of `js/standalone.js` and `js/app.js` in `eslint.config.mjs`; a name only `app.js` uses goes in the `js/app.js` block.
- A function called by its name (the `data-init` of a page, `runPageInit()` of `js/common.js`) or from an external callback is listed in the `varsIgnorePattern` of `no-unused-vars` in `eslint.config.mjs`.
- Declare the functions and constants a test needs at the top level of the script: `tests/jest/transform.cjs` exports only the top-level `function`, `const`, `let` and `class` declarations to the Jest tests.
- No text shown to visitors in the scripts: use `getMessage('key')` with the key in `_data/messages.json` in every language.
- Syntax ES2022 at least (see the comment on `ecmaVersion` in `eslint.config.mjs`); no API newer than ES2023 (`Object.groupBy`, `Promise.withResolvers`...), which Node 20 of the CI lacks.
- Each `fetch` to a new origin, and each new third-party script, needs its entry in the CSP of `_headers` and an update of SECURITY.md (`update-docs` skill).
- No inline script and no inline event handler (`onclick=`, `onload=`) in a page or a partial, nor `eval` / `new Function` in a script: the `script-src` of `_headers` has neither `'unsafe-inline'` nor `'unsafe-eval'`. A script goes in a file of `js/`; the one inline script, the theme of `_includes/base.njk` that must run before the first paint, is allowed by its `sha256` hash in `_headers`, to compute again on any change of its text (`page-health.browser.spec.js` fails on the violation otherwise); a handler is an `addEventListener`, and the start-up function of a page is named by `init` in its data (`data-init` on `<body>`, called by `runPageInit()` of `js/common.js`, which only accepts the names of `pageInits`).
- Never edit, lint or reformat the vendored `*.min.js`: a new version is downloaded by hand and recorded in `.github/vendor-versions.json`, then README.md is updated (`update-docs` skill).
- Before using an API of a vendored library, check its version in `.github/vendor-versions.json` and read the docs of that version (context7), not of the latest one: Bootstrap 4 (`data-toggle`, not the `data-bs-*` of Bootstrap 5), Popper 1, jQuery 3.
- `js/analytics.js` is only added by the production build on Netlify: never add Google Analytics elsewhere, and never load `gtag.js` (nor a Consent Mode ping) before the visitor allows audience measurement in the consent banner of `_includes/consent-banner.html` (`hasConsent('analytics')` of `js/consent.js`).
- `js/consent.js` (deferred, the first script of the head of every page, so it never holds the first paint back: the banner of `_includes/consent-banner.html`, at the top of the body, is shown on a first visit by the inline script of the head, `html.consent-pending`) keeps the choices of the consent banner: a third-party script that may set cookies (Google, Calendly, Botpress, any new one) loads only through `whenConsented('services', ...)` or after `hasConsent('services')`, never on its own.
- `service-worker.js` is network first for pages, scripts and styles: a change of its cached list or strategy needs its test `js/service-worker.test.js` updated.
- The blog page injects an article fetched from `/.netlify/functions/article` into `#article-shape` (`initBlogPage` of `js/app.js`): it loads `css/standalone.css` and `js/standalone.js` itself (the blog `<head>` only preloads them, with the default article, in `_includes/head-links.html`) and strips what must stay unique on the page (`#ftco-navbar`, `#ftco-footer`, the loader, the visit counter, the consent banner). A new page-wide element of an article must be stripped there too, by its real current id: a selector matching nothing fails silently, and ids and classes get renamed often here.
- `sessionStorage` `currentHash` holds either a home section id (`resume-section`) or a blog article slug: validate which kind it is before using it (an article slug only when it is a real article). `saveHashToSession` refreshes the language switcher when the hash changes; the `.nav-link` loops that map links to sections exclude the hero arrow (`:not(.mouse-icon)`). A switcher or a nav link pointing at the wrong section usually comes from what feeds `saveHashToSession`.
- Before calling a selector of the JS dead, check the markup actually lacks it; before deleting a class that looks unused, check it isn't added at runtime by a plugin or borrowed by custom markup (`.mfp-close` on the contact window).
- Each change of a script comes with its Jest test next to it (`js/app.js` → `js/app.test.js`), and the coverage stays at 100 %.
