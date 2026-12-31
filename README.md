# Portfolio&nbsp;[![Netlify Status](https://api.netlify.com/api/v1/badges/3ca3f0ca-21e5-4549-a46e-a8dc9a87131c/deploy-status)](https://app.netlify.com/sites/nicoboga/deploys)&nbsp;[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=nicoboga4075_Portfolio&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=nicoboga4075_Portfolio)&nbsp;[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=nicoboga4075_Portfolio&metric=coverage)](https://sonarcloud.io/component_measures?id=nicoboga4075_Portfolio&metric=coverage)

### 🚀  Live Site
This project is deployed on **Netlify** : https://nicoboga.netlify.app

The blog has an Atom feed in each language: [English](https://nicoboga.netlify.app/feed_en.xml) and [French](https://nicoboga.netlify.app/feed_fr.xml).

### 🗂️ Project Structure
The site is built with [Eleventy](https://www.11ty.dev): the pages are HTML files with a front matter, laid out by `_includes/base.njk` and filled from `_data/`. `npm run build` compiles them in place, and the repository root is the folder Netlify publishes.

For an interactive diagram of this architecture, open [GitDiagram](https://gitdiagram.com/nicoboga4075/Portfolio): it generates it from the GitHub repository (replace `hub` with `diagram` in any GitHub URL), and each box links to its file or folder.

```
Portfolio/
├── index_en.html, index_fr.html   Home page, one file per language (as are all the pages below)
├── blog_*.html                    Blog
├── policy_*.html, terms_*.html    Privacy policy and terms of use
├── coaching_*.html                Neoply coaching offer (CV, LinkedIn, interviews)
├── 404.html                       Not found page
├── articles/                      Blog articles (+ articles.11tydata.js, their shared data)
├── projects/                      Project pages (+ projects.11tydata.js, their shared data)
├── _includes/                     base.njk layout and the partials of the pages and articles
├── _data/                         Texts of the site in every language (nav, hero, about, resume, projects, blog...)
├── js/                            Site scripts (app.js and its ES modules in modules/, common.js, consent.js, botpress.js, analytics.js...), vendored *.min.js, Jest tests
├── css/                           Site styles (common.css, app.css, standalone.css) and vendored styles
├── fonts/, images/                Poppins and the icon fonts, pictures (one folder per use: blog, projects, skills, icons, companies, schools, profile...)
├── assets/                        Sources of the Android app icon and splash screen (the avatar of android-chrome-512x512.png on white, splash-dark.png in a white disc on black; assets/dev/ the same with a red DEV sash, for the dev app) and assets/www/, the one blank page the apps ship (webDir), both loading their site, assets/notification-icon.xml and assets/notification-avatar.png, the icon of the notifications (the P of the logo, one colour) and the avatar at their right (icon-only.png at 256 px), and assets/store/, the Google Play screenshots (en, fr) and feature graphic; the icon and splash sources turned into every launcher size of android/ by npx capacitor-assets generate --android; hidden from the live site by _redirects
├── docs/public/                   Certificates (PDF, no image, no video)
├── videos/                        The project videos and the background video of the presentation article, their subtitles in vtt/
├── netlify/functions/             Netlify functions in TypeScript (article, env, visit), their shared HTTP helpers and their rate limit per visitor (counts in Netlify Blobs)
├── api/                           articles.json, projects.json and experiences.json for the chatbot, glossary_<lang>.json for the word of the day of the app, written by the build (not committed)
├── service-worker.js              Offline cache (network first for pages, scripts and styles)
├── tests/                         Jest tests of the Netlify functions (tests/jest), Playwright (tests/playwright), Cypress (tests/cypress), Robot Framework (tests/robot, with ROBOT_FRAMEWORK.md), Pester (tests/powershell) and Bats (tests/bash) tests
├── scripts/                       The Bash scripts of npm run release, tag-version, push-all and rollback-reflog
├── .github/                       GitHub Actions workflows, Dependabot, vendored versions check
├── .githooks/pre-commit           Git hook: the lockfile checked with npm 10 when the npm files change, npm run lint before a commit made outside Claude Code (core.hooksPath, set by npm run hooks:install)
├── .claude/                       Claude Code settings, hooks, skills, agents and the portfolio-dev plugin
├── .eleventy.js                   Eleventy configuration (also writes sitemap.xml, feed_*.xml, api/*.json and feed/*.jpg)
├── gen-redirects.js               Writes _redirects from config of package.json
├── uglify-code.js                 Minifies the site scripts after the build
├── inline-critical.mjs            Inlines the critical CSS of every page with beasties, on the Netlify production build
├── minify-css.mjs                 Minifies the stylesheets with lightningcss and cuts Bootstrap and Animate.css down to the rules the site uses, on the Netlify production build
├── compress-articles.mjs          Writes a copy of each article compressed with the strongest brotli, which the article function sends, last step of the Netlify production build
├── subset-icons.mjs               Cuts the Icomoon font and its stylesheet down to the icons the site uses, just before inline-critical.mjs
├── azure-stage.js                 Copies the public files of the build into .azure/ with staticwebapp.config.json, for the Azure Static Web Apps deploy
├── hide-folders.js                Hides the generated folders (.eleventy, .netlify, .playwright-mcp, api, logs, node_modules, reports) after each build, each npm install (postinstall), each Playwright MCP call (hook of .claude/settings.json) or with npm run hide:folders: hidden attribute on Windows, hidden flag on macOS, .hidden file on Linux
├── work-years.js                  The years of a job on the back of the work experiences counter
├── experience-period.js           The months and the status of each experience of api/experiences.json
├── adb-reverse.js                 Forwards the dev port of netlify.toml from the Android device (npm run adb:reverse, adb:unreverse)
├── android-version.js             Gives the Android project of each sync the version of package.json the pictures of its notifications and without the permission of exact alarms (capacitor:sync:after hook of npx cap sync and npx cap run android)
├── lint-scripts.js                Lints the PowerShell of .gitlab/ with PSScriptAnalyzer (settings in .gitlab/PSScriptAnalyzerSettings.psd1), the bash -c scripts of package.json with ShellCheck and the workflows with actionlint (npm run lint:ps, lint:sh)
├── lighthouse-report.js           The Lighthouse report of a page on mobile or desktop, the live site by default (npm run lighthouse:mobile, lighthouse:desktop)
├── _headers, _redirects           Netlify headers (CSP, cache) and redirects
├── netlify.toml                   Netlify build settings and plugins
├── .gitlab/.gitlab-ci.yml         GitLab CI pipeline (self-hosted Windows runner, see CI/CD below)
└── *.md                           README.md, SECURITY.md, CHANGELOG.md, CONTRIBUTING.md, CLAUDE.md
```

Generated and not committed: `.eleventy/` (output of `npm run dev`), `api/`, `sitemap.xml`, `feed_*.xml`, `feed/` (the pictures of the feeds), `reports/` (test reports) and `logs/`.

### 🪝 npm `pre` and `post` scripts
`npm run <name>` also looks in [`package.json`](package.json) for a `pre<name>` and a `post<name>` script, and runs them before and after `<name>`. So `npm run playwright` first downloads the missing browsers (`preplaywright`), and `npm run cypress` the missing Cypress binary (`precypress`). `--ignore-scripts` skips them, only for the command it is given to: after the `npm ci --ignore-scripts` of the CI, `npm run playwright` still runs `preplaywright`. The other commands that skip them are in [CONTRIBUTING.md](CONTRIBUTING.md#npm-pre-and-post-scripts).

### 🔌 Local Ports
`npm run dev` ([`dev-watch.js`](dev-watch.js)) and the Claude Code hooks listen on these local ports:

| Port | Value | Set in | Listened on by | Role |
|---|---|---|---|---|
| `port` | 8888 | `[dev]` of [`netlify.toml`](netlify.toml) | browser-sync | The local site, the one address to open: it reloads the page after each build and forwards everything else to netlify dev. The Netlify functions trust `http://localhost` on any port only under netlify dev (`CONTEXT` is `dev`) |
| proxy port | free, picked by the system | `dev-watch.js`, written to `.netlify/dev-proxy-port` while it runs (read by the status line) | netlify dev | Serves `.eleventy` with `_redirects`, `_headers`, the environment variables and the functions (`/.netlify/functions/*`), behind browser-sync |
| `staticServerPort` | 3999 | `[dev]` of `netlify.toml` | the static server of netlify dev | Serves the files of `.eleventy` as they are, without `_redirects` nor `_headers` |
| functions port | free, picked by netlify dev (`functionsPort` of `[dev]` would fix it, not set) | netlify dev | the functions server of netlify dev | Runs `netlify/functions/*.mts`; the proxy port forwards `/.netlify/functions/*` to it, nothing else calls it |
| Blobs port | free, picked by netlify dev | netlify dev | the local Netlify Blobs server | Holds the call counts of `isRateLimited` (`shared/rate-limit.mts`) in `.netlify/blobs-serve`; the functions reach it through the `NETLIFY_BLOBS_CONTEXT` netlify dev gives them, with a random token (403 without it) |
| database port | free, picked by netlify dev, on `localhost` only | netlify dev | NetlifyDB, a local Postgres (PGlite) that netlify dev always starts | Unused: the visit counter is on Supabase |
| translation port | 4799 | the url of the `/post-edit` http hook in [`.claude/settings.json`](.claude/settings.json) | [`translation-hook-server.mjs`](.claude/hooks/translation-hook-server.mjs) | Checks every `_data/*.json` file Claude edits (valid JSON, every language with the same shape); started by a SessionStart hook, stops after 2 hours without a request. Not part of the site |
| Static Web Apps CLI | 4280 | the default of `swa start` | `swa start .azure` (`npm run azure:preview`) | Serves the Azure deploy folder with `staticwebapp.config.json`, only while checking the Azure copy by hand (see "Azure setup") |

How the three ports of the site work together:

- **port (browser-sync)** is the only one to open. It holds the fixed port of `[dev]`, so netlify dev can't take it: `dev-watch.js` gives netlify dev a free port instead (`--port`), and starts browser-sync on `port` once netlify dev answers. With `--sync` (`npm run dev:watch -- --sync`, `npm run dev -- --sync`), its ghost mode plays a click, a scroll or a change of page of one browser in every other one open on `port`, the computer and a phone through `adb reverse` side by side. The scroll lands at the same place of the same section (`section[id]`) by default, whatever the layout, through a script `dev-watch.js` adds to the client of browser-sync; `--sync=percent` keeps browser-sync's share of the page height (off by a few lines between a computer and a phone, whose sections don't have the same proportions), `--sync=pixel` the same offset; the forms stay out, so a typed text or a sent contact form is never repeated, but a button is a click: a choice in the cookie banner of one browser is made in the others too. With `--adb`, `adb-reverse.js --watch` forwards `port` again to each Android device each time it connects or loses it (checked every 10 seconds) (see "To preview on a phone or a tablet" in CONTRIBUTING.md).
- **proxy (netlify dev)** does what Netlify does in production: the pretty URLs and the 404 of `_redirects`, the headers of `_headers` (CSP included), the environment variables and the functions. Opening it directly works, but without the reload after each build, and without seeking in the videos. On Windows, netlify-cli older than 27.12 answers 403 there for `docs/public/*`: update it.
- **static** is the plain file server behind the proxy, which nothing else calls. It ignores `Range`, so `dev-watch.js` answers the byte ranges of `docs/public/*` and `videos/*` itself (the videos can then be sought), from the files of `.eleventy`, with the headers `_headers` gives them (`headersFor`).

Under netlify dev, no edge function and no inspector port open: the project has no `netlify/edge-functions/`, and `--inspect` isn't passed. A function that returns a stream opens one more short-lived port on `localhost`, closed once the body is sent.

The tests that open the built site (the `*.browser.spec.js` Playwright specs, Cypress, Robot Framework) use one more, a free port that [`serve-build.mjs`](tests/serve-build.mjs) prints at start-up. The Android app ([`capacitor.config.js`](capacitor.config.js)) loads the local site on `port` too, forwarded from the device by `npm run adb:reverse`. How to preview on a phone or a tablet (USB or Wi-Fi pairing, the screen kept on, Chrome or the app, an iPhone or an iPad through the public tunnel of `npm run dev:live:watch`) is in "To preview on a phone or a tablet" of [CONTRIBUTING.md](CONTRIBUTING.md); in Claude Code, `/run-portfolio phone-browser` opens the site in Chrome on the device and `/run-portfolio apk` installs the app.

```mermaid
flowchart LR
  browser(("Browser"))
  claude(("Claude Code"))

  subgraph dev ["npm run dev (dev-watch.js)"]
    bs["browser-sync<br/>port (netlify.toml)"]
    nd["netlify dev<br/>proxy port (free, .netlify/dev-proxy-port)"]
    st["static server<br/>staticServerPort (netlify.toml)"]
    fn["functions server<br/>functions port (free)"]
    bl["Netlify Blobs<br/>Blobs port (free)"]
  end
  out[/".eleventy"/]

  subgraph hooks ["Claude Code hooks"]
    th["translation-hook-server.mjs<br/>translation port (.claude/settings.json)"]
  end
  data[/"_data/*.json"/]

  browser -->|"a page, a function, a file, on localhost"| bs
  bs -->|"a page: /en, /fr/blog"| nd
  bs -->|"a function: /.netlify/functions/*"| nd
  bs -->|"a byte range of docs/public/* or videos/*, headers of _headers added"| out
  nd -->|"the page after _redirects, with _headers"| st
  nd -->|"/.netlify/functions/*"| fn
  fn -->|"rate limit counts"| bl
  st --> out
  claude -->|"POST /post-edit after Edit / Write"| th
  th -->|"checks the edited file"| data
```

### ✉️ Contact Form
The contact form of the home page ([`_includes/index-contact.html`](_includes/index-contact.html), run by `initContactForm` and `sendEmail` of [`js/modules/contact.js`](js/modules/contact.js)) sends each message twice on the live site: as an e-mail from the visitor's Gmail account, then as a copy in [Netlify Forms](https://docs.netlify.com/manage/forms/setup).

1. The Google scripts (Google API client, Google Identity Services, reCAPTCHA) load once the form scrolls into view and the visitor allows the third-party services of the cookie banner ([`js/consent.js`](js/consent.js)); until then the form shows a notice whose button allows them; the send button stays disabled until the reCAPTCHA is solved.
2. On submit, the native submission is cancelled and each field is checked (`validateContactForm`: required, then its `minlength` and `maxlength` once trimmed), its error under it in the language of the page and the focus on the first refused one; then Google asks the visitor for the `gmail.send` scope (OAuth client `ENV_CLIENT_ID`); the page checks for the token every 3 seconds and gives up after 2 minutes, long enough to sign in to Google on a phone.
3. With the token, the Gmail API sends the message from the visitor's account to the address of `<meta name="email">`; the result shows in `#callback-form`, and on the live site the session storage is cleared, so the next message asks for consent again.
4. If the send fails (no consent in time, Google refusing the in-app browsers of LinkedIn or Instagram, no Google account, Gmail unreachable), `#callback-form` shows the error with a `mailto:` link (`contact-mailto` of `_data/messages.json`) that opens the visitor's mail app with the subject and the message filled in.
5. On https only, whether the e-mail was sent or not, the form fields, the reCAPTCHA answer and `form-name=contactForm` are then posted with `fetch` to the home page of the language (`/en` or `/fr`, since `/` redirects with a 301 and would lose the POST), so the visitor stays on the page.

The token client asks for `gmail.send` alone, with `include_granted_scopes: false`: the default `true` (incremental authorization, Google's advice for an app that asks for scopes one after the other) would merge into the token every scope the account granted to the Google Cloud project before, and an unverified one of them brings back the "Google hasn't verified this app" screen although the app and `gmail.send` are verified (seen on the owner's account, through the Google Analytics client of the same project). The form asks for one scope and drops its token after the send, so the narrow token costs nothing (choice and trade-off in the `third-party-apis` skill).

```mermaid
sequenceDiagram
  actor visitor as Visitor
  participant page as Home page (js/app.js)
  participant env as env function
  participant google as Google (OAuth, reCAPTCHA)
  participant gmail as Gmail API
  participant forms as Netlify Forms

  visitor->>page: scrolls to the contact form
  page->>env: GET /.netlify/functions/env
  env-->>page: ENV_CLIENT_ID, SITE_RECAPTCHA_KEY
  page->>google: loads the API client, Identity Services and reCAPTCHA
  visitor->>google: solves the reCAPTCHA
  visitor->>page: Send
  page->>google: requestAccessToken (gmail.send)
  google-->>visitor: consent window
  loop every 3 seconds, 2 minutes at most
    page->>google: gapi.client.getToken()
  end
  alt token given
    page->>gmail: POST users/me/messages/send
    gmail-->>page: sent or refused
  end
  page-->>visitor: success, or the error with the mailto: link
  opt on https
    page->>forms: POST /en or /fr (form-name, fields, g-recaptcha-response)
  end
```

| Netlify Forms setting | Where | Role |
|---|---|---|
| `data-netlify="true"`, `name="contactForm"` | the `<form>` tag | Netlify detects the form at deploy time and stores its submissions under the name `contactForm` |
| `netlify-honeypot="bot-field"` | the `<form>` tag and a hidden `bot-field` input | A submission with that field filled is dropped as spam |
| `data-netlify-recaptcha="true"` | the `<form>` tag | Netlify checks the `g-recaptcha-response` field with the custom reCAPTCHA keys `SITE_RECAPTCHA_KEY` and `SITE_RECAPTCHA_SECRET` (Netlify environment variables) |

The submissions are listed in the Netlify UI (Project configuration, Forms) or with `netlify api listSiteForms --data '{"site_id":"<site id>"}'` (`submission_count`, `last_submission_at`). A copy refused by Netlify is logged in the console, the e-mail being sent anyway.

On the local site (http, `npm run dev`) no copy is posted to Netlify Forms, the Gmail token is kept in memory for the next messages, and the `env` function returns Google's test reCAPTCHA key. The dev Android app (Portfolio Dev) loads that local site, so it never posts the copy either; the prod app (Portfolio) loads the live site and posts it. In the prod app, Google opens its sign-in and consent and the Gmail send works (tried on 2026-12-11, Android 17), so the `mailto:` link is left for the in-app browsers Google refuses.

### 📦 Vendored Libraries
The third-party libraries in `js/` and `css/` are downloaded manually (not npm dependencies), so [Dependabot](.github/dependabot.yml) can't track them. Their versions are recorded in [`.github/vendor-versions.json`](.github/vendor-versions.json) and checked weekly by the [`vendor-versions`](.github/workflows/vendor-versions.yml) workflow, which opens a GitHub issue when a newer release is available. The same check runs on any clone, with Node and access to npm only: `node .github/scripts/check-vendor-versions.mjs` prints the table of that issue and writes it to `vendor-report.md` (git-ignored); on a fork, the workflow needs to be enabled in the Actions tab, and opens its issue there only if issues are enabled and the `dependencies` label exists. See also [SECURITY.md](SECURITY.md#utilities).

| Library | Version | Source | Purpose |
|---|---|---|---|
| jQuery | 3.8.0 | [npm](https://www.npmjs.com/package/jquery) | DOM manipulation and events used across the site's JS |
| jQuery Migrate | 3.6.0 | [npm](https://www.npmjs.com/package/jquery-migrate) | Safety net for the deprecated jQuery APIs Owl Carousel calls (`$.proxy`, `$.type`...), which jQuery 3 still has and jQuery 4 removes; loaded with it only |
| jQuery Easing | 1.4.1 | [npm](https://www.npmjs.com/package/jquery.easing) | Extra easing functions for the smooth-scroll nav links |
| Bootstrap | 4.6.2 | [npm](https://www.npmjs.com/package/bootstrap) | CSS grid/layout and UI components on the index and blog pages |
| Popper.js | 1.16.1 | [npm](https://www.npmjs.com/package/popper.js) | Positions Bootstrap's dropdowns and tooltips |
| Chart.js | 4.6.4 | [npm](https://www.npmjs.com/package/chart.js) | Renders the skills/career doughnut charts |
| Owl Carousel | 2.3.4 | [npm](https://www.npmjs.com/package/owl.carousel) | Powers the testimonial/project carousels |
| Animate.css | 3.7.2 | [npm](https://www.npmjs.com/package/animate.css) | CSS animation classes applied on scroll-in |
| i18next | 26.7.2 | [npm](https://www.npmjs.com/package/i18next) | Client-side translations for the multi-language pages |
| chartjs-plugin-doughnutlabel-v3 | 1.2.0 | [npm](https://www.npmjs.com/package/chartjs-plugin-doughnutlabel-v3) | Draws the centered label inside Chart.js doughnut charts |
| d3-array | 3.2.5 | [npm](https://www.npmjs.com/package/d3-array) | Array helpers d3-geo needs, loaded before it with the globe |
| d3-geo | 3.1.2 | [npm](https://www.npmjs.com/package/d3-geo) | Draws the globe of the visited countries (orthographic projection on a canvas), loaded once the globe comes into view |
| TopoJSON Client | 3.1.0 | [npm](https://www.npmjs.com/package/topojson-client) | Turns the world map into the country shapes and borders of the globe |
| World Atlas (Natural Earth 1:110m) | 2.0.2 | [npm](https://www.npmjs.com/package/world-atlas) | The world map of the globe (`js/countries-110m.json`, Natural Earth data in the public domain) |

jQuery, jQuery Migrate, Bootstrap and Animate.css are intentionally kept below their latest major release - see [SECURITY.md](SECURITY.md#major-versions-held-back-on-purpose) for why each one is pinned.

### 🖼️ Images
The pictures of `images/` are the author's own or come from the sources below, each under a license that lets the site use them. An image of someone else is credited in "Intellectual property" of the terms pages (`terms_en.html`, `terms_fr.html`) in every language, what it shows, its author linked to their profile, its page and its license linked, and the changes made (cropped, converted), and that credit is checked by [`tests/playwright/terms-credits.spec.js`](tests/playwright/terms-credits.spec.js). It is kept in AVIF, no bigger than the site shows it (300 px for the round image of a card).

| Source | License | Credit | Used for |
|---|---|---|---|
| [Wikimedia Commons](https://commons.wikimedia.org) | The one of each file (CC BY-SA, Apache 2.0, public domain...) | As its license says (required for CC BY-SA, with the same license for a changed version) | The TEEXMA and Tux logos of the skills, the Elasticsearch, PowerPoint, Excel and Word logos of the projects, the Google Meet, Google Maps and Microsoft Teams logos of the coaching page |
| [Logo.dev](https://logo.dev) | Its terms of use | A link to Logo.dev | The logos of the companies, certificates and some tools and services |
| [Lucide](https://lucide.dev) | ISC | Recommended | The handshake icon of the coaching page |
| [Unsplash](https://unsplash.com) | [Unsplash License](https://unsplash.com/license), never an Unsplash+ image | Not required, asked for | The robot photo of the LLM skill card |
| [Pixabay](https://pixabay.com) | [Pixabay Content License](https://pixabay.com/service/license-summary) | Not required, asked for | None yet |
| [Freepik](https://www.freepik.com) | [Freepik free license](https://www.freepik.com/legal/terms-of-use), never a premium image | Required | None yet |

### ⚙️ CI/CD
The project runs two CI pipelines on every push to `main`: GitHub Actions in the cloud, and GitLab CI on a local runner (installed below). Netlify and the Azure copy deploy the site once the Node.js CI of GitHub Actions passed on the commit, its tests and its `sonar` job included, the macOS job of `cross-os` aside (a run that failed on it alone still deploys) (`netlify-build.yml`, `azure-static-web-apps.yml`).

#### Skipping a build

A marker anywhere in the commit message (in the last commit of a push, for a push of several commits) skips the builds of that push; the next push without one builds and deploys everything, the skipped commits included:

| Marker | GitHub Actions | GitLab CI | Netlify | Azure |
|---|---|---|---|---|
| `[skip ci]` | Skipped | Skipped | Skipped | Skipped (no Node.js CI to wait for) |
| `[skip netlify]` | Runs | Runs | Skipped (the push build by Netlify, the build hook by `netlify-build.yml`) | Deployed |

Use it for a commit that changes nothing visitors see (docs, comments, tooling), never to get a commit that fails its tests online: a skipped commit goes online with the next one.

#### GitHub Actions

Every job runs on Linux (`ubuntu-latest`) but `cross-os`, the one job on Windows and macOS, kept for what only those systems can break (the hidden folders, the global netlify-cli path, the Jest tests and the build, WebKit as Safari's engine): the quotas of GitHub Free, read in the [GitHub docs](https://docs.github.com/en/actions/reference/limits) on 2026-12-09, make Linux the cheapest, largest and most available runner, and macOS the scarcest.

| GitHub Free, standard runners | Linux (`ubuntu-latest`) | Windows (`windows-latest`) | macOS (`macos-latest`) |
|---|---|---|---|
| Public repository (this one) | free, no minute counted | free, no minute counted | free, no minute counted |
| Private repository: price per minute, from the $12 included each month | $0.006 (about 2,000 minutes) | $0.010 (about 1,200 minutes) | $0.062 (about 190 minutes) |
| Hardware for a public repository | 4 vCPU, 16 GB, x64 | 4 vCPU, 16 GB, x64 | 3 vCPU (M1), 7 GB, arm64 |
| Concurrent jobs | 20 in all | 20 in all | 5 at most, out of the 20 |
| Per job | 6 hours at most | 6 hours at most | 6 hours at most, and a queue when GitHub lacks capacity |

A green run of 2026-12-09 took about 25 billed minutes on Linux (13 jobs), 6 on Windows and 20 on macOS (each job rounded up to the minute): free here, it would cost about $1.45 a push in a private repository, macOS alone $1.24 of it, so the $12 of the month would last about 8 pushes. Running every job on the three systems would multiply that for no more coverage, since the lint and the end-to-end tests give the same result on Linux, and the 5 macOS jobs at most would queue. The macOS runners are also the ones GitHub runs short of: a `cross-os (macos-latest)` that no runner took after 15 minutes is cancelled and fails the run, so that job is optional for the deploys: `ci-passed.mjs` lets a run through when the macOS job is its only failed one, every other job and `sonar` having passed (Windows and Linux run the same Jest tests and build, and the `playwright` job WebKit too), and a rerun of that job alone (`gh run rerun <run id> --failed`) turns the run green again (see the `fix-ci` skill).

| Workflow | Trigger | What it does |
|---|---|---|
| `node.js.yml` (Node.js CI) | push and pull request on `main` | `lint-scripts`: `npm run lint` in sh, as on macOS and Linux (html-validate, Stylelint, ESLint, the TypeScript type check `tsc --noEmit`, then PSScriptAnalyzer, ShellCheck and actionlint, the actionlint release checked against its SHA-256). `cross-os`: on `windows-latest` and `macos-latest`, the Node of `.nvmrc`, `npm ci`, `npm run hide:folders` (attrib, chflags) and a check that `node_modules` got the hidden attribute or flag, the global `netlify-cli` installed at an exact version (without its install scripts) and found and run where `dev-watch.js` looks for it, as `npm run dev` does, `npm run jest`, on macOS `npm run playwright` (Chromium, Firefox and WebKit, report `reports-playwright-macos`), then `npm run build`, the lint left to `lint-scripts` since its result does not depend on the system (see "Windows, macOS and Linux" in CONTRIBUTING.md). `bats`: the Bats tests of `scripts/` and `.githooks/pre-commit` (`npm run test:sh`), each in a temporary git repository with a local bare origin, with their JUnit report (`reports-bats`). `trivy`: [Trivy](https://trivy.dev) (`aquasecurity/trivy-action` pinned to its commit) scans the checkout in one pass of `trivy fs` for the known vulnerabilities of every lockfile (`package-lock.json` with its dev dependencies, `tests/robot/requirements.txt`), misconfigurations and committed secrets, `CRITICAL` and `HIGH` with a fixed release only, its database cached by the action one day at a time; such a finding fails the job (`exit-code: 1`) and so holds back the Netlify and Azure deploys, as the SonarCloud quality gate does (update the package, or list a finding judged harmless in a `.trivyignore` with its reason); the job uploads its SARIF, even after a failed scan, to GitHub code scanning (category `trivy`, next to CodeQL; not for a pull request from a fork, whose token cannot write alerts) and to the `reports-trivy` artifact, with `security-events: write` on that job only. `build`: `npm ci` and `npm run build` on the LTS releases of Node 20 (`lts/iron`, past its end of life, kept for backward compatibility), 22 (`lts/jod`) and 24 (`lts/krypton`). `jest`, `playwright` (Chromium, Firefox and WebKit, in the official Playwright image `mcr.microsoft.com/playwright:v<version>-noble` of the version in `package-lock.json`, read by a small `playwright-image` job, so the browsers and their system libraries come with the image instead of an `apt-get` from an Ubuntu mirror that could take over 12 minutes, run as the runner's user 1001 as the Playwright docs advise, and the job stopped after 20 minutes so it never holds the runner for hours), `cypress` (its binary cached on `~/.cache/Cypress` per Cypress version of `package-lock.json`) and `robot` (Python 3.14, the lock with hashes of [`tests/robot/requirements.txt`](tests/robot/requirements.txt), wheels only, on the preview build served by `serve-build.mjs`): side by side on the Node of [`.nvmrc`](.nvmrc) (22.24.0, also read by Netlify for its build and by the other workflows), each failing the run on a failed test and uploading its reports (`reports-jest`, `reports-playwright`, `reports-cypress` with the screenshots only, never the site Cypress builds next to them in `reports/cypress/site/`, `reports-robot`) even then. `sonar`: once the four test jobs are done, as the `sonar` stage of GitLab, SonarCloud scan of the Jest and Playwright reports, also after a failed test or when a test job crashed before uploading its reports (the analysis then runs without them), skipped for Dependabot. Every job declares `permissions: contents: read` (plus `security-events: write` for `trivy`) and a `timeout-minutes` a few times its usual length, so a stuck job never holds a runner for the 6 hours of GitHub's default (the Claude Code workflows too: 30 minutes for the review, 60 for `@claude`) |
| `claude-code-review.yml` (Claude Code Review) | pull request opened, pushed or reopened | Claude reviews the pull requests of the repository owner, including the commits Claude pushes on them, and leaves inline comments, then posts one comment with the issues to close, update or open, when there are some. On a Dependabot pull request (which the `code-review` plugin skips as automated), Claude reads the release notes instead and posts one comment: a verdict, the changes that affect this repository, the issues to close, update or open, the overrides of package.json to add, change or remove (from the output of `npm run check:overrides` and `npm audit`, and, for an update of html-validate, Stylelint, ESLint or TypeScript, of the matching `npm run lint:html`, `lint:css`, `lint:js` or `lint:ts`, run by steps of the workflow after an `npm ci --ignore-scripts`, since the action denies Claude the commands that run code of the checkout on a Dependabot pull request), and a reminder to run `npm approve-scripts <name>` when an `allowScripts` entry of package.json still pins the old version (Dependabot never updates it, and npm 12 would then skip the install scripts). Skipped on a pull request that changes this workflow itself |
| `claude.yml` (Claude Code) | an issue or comment that mentions `@claude` | Claude answers, edits the code and pushes a branch with a "Create PR" link. Only people with write access can call it (never a bot, so it can't trigger itself). It can't change `.github/workflows/` (the Claude GitHub App has no `workflows` permission) nor open pull requests itself |
| `confluence.yml` (Confluence) | push on `main` that changes one of the published files, or by hand | Publishes README.md, CONTRIBUTING.md, SECURITY.md, CHANGELOG.md and `tests/robot/ROBOT_FRAMEWORK.md` to a Confluence space with [mark](https://github.com/kovetskiy/mark) (its Docker image pinned by digest), one page per file titled after its file name (README, CONTRIBUTING...), updated in place, so the repository stays the source. Skipped until the repository variable `CONFLUENCE_BASE_URL` is set, with `CONFLUENCE_SPACE` (space key, `PORTFOLIO`) and `CONFLUENCE_PARENT` (title of the parent page, `Portfolio Home`), and the secrets `CONFLUENCE_USER` (email of the Atlassian account, a secret so that the public logs mask it) and `CONFLUENCE_API_TOKEN`. `contents: read` |
| `netlify-build.yml` (Netlify build) | end of each run of Node.js CI on a push to `main` | Starts the Netlify production build once the Node.js CI passed on the commit, its tests and its `sonar` job included (`.github/scripts/ci-passed.mjs`, the same check as the Azure deploy): a `POST` on the build hook of the `NETLIFY_BUILD_HOOK` secret, only while that commit is still the head of `main` (a build hook builds the head of the branch). The `ignore` command of `netlify.toml` (`ci-passed.mjs --netlify-ignore`) cancels the production build Netlify starts at the push itself, since the CI is not done yet; a build hook goes through it, and deploy previews build as before. Without the secret it builds nothing and warns. `[skip netlify]` in the commit message skips it, as Netlify skips the push (a build hook would not); `[skip ci]` skips the Node.js CI on GitHub, so neither Netlify nor Azure deploys. `contents: read`, `actions: read` |
| `jira.yml` (Jira) | end of each run of Node.js CI on a push to `main` | Keeps one Jira ticket per failure (`.github/scripts/jira-ci.mjs`): a failed run opens the task "CI failed on main: Node.js CI" (label `ci-failure`) with the commit, the run link and the failed jobs and their step, or comments the one already open; the next green run comments it and moves it to done. Cancelled and skipped runs and the pull requests are left out. Skipped until the repository variable `JIRA_BASE_URL` is set (the Atlassian gateway, `https://api.atlassian.com/ex/jira/<cloud id>`), with `JIRA_PROJECT` (project key, `PORTFOLIO` when unset), and the secrets `CONFLUENCE_USER` (email of the Atlassian account) and `JIRA_API_TOKEN` (see "Jira token" below). `contents: read`, `actions: read` (the failed jobs of the run) |
| `azure-static-web-apps.yml` (Azure Static Web Apps) | end of each run of Node.js CI on a push to `main`, or by hand | Only when the Node.js CI of the commit passed, every job (build, lint, Jest, Playwright, Cypress, Robot Framework, Bats, Trivy) and the `sonar` job, run and passed (the SonarCloud quality gate), the macOS job of `cross-os` aside: a run that failed on that job alone still deploys; a run by hand checks the last finished push run of its commit; the CI of a commit `main` has already moved past deploys nothing, the CI of the newer commit does (the workflow checks out the head of `main`, never a ref named by the CI run, SonarCloud S7631). Then deploys the site to Azure Static Web Apps next to Netlify (see "Hosting alternatives" below): `npm ci`, the production build (`CONTEXT=production`), then [`azure-stage.js`](azure-stage.js) copies the public files alone into `.azure/` with the `staticwebapp.config.json` it writes from `_redirects` and `_headers`, and `Azure/static-web-apps-deploy` uploads that folder with the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret. The `AZURE_DEPLOY` repository variable sets what a push does, as the Netlify settings do: `production` or unset publishes it, `staging` deploys it to the `staging` preview environment and leaves production as it is (a locked deploy), `off` builds nothing (stopped builds); a run by hand deploys to its `target` input (`production` or `staging`) whatever the variable. One deploy at a time (`concurrency`). `contents: read`, `actions: read` (the jobs of the Node.js CI run) |
| `vendor-versions.yml` (Vendor library version check) | every Monday at 06:00 UTC, or by hand | Compares the libraries vendored in `js/` and `css/` (`.github/vendor-versions.json`) with npm, and opens or updates the "Vendor library updates available" issue with the latest release of the current major and the latest release |
| CodeQL (default setup) | push and pull request | Security analysis of the JavaScript / TypeScript (including the scripts inside the HTML) and of the workflows |

##### Dependabot

`.github/dependabot.yml` checks:

- the npm dependencies every day at 06:00 Europe/Paris, weekends included (a cron schedule: the `daily` interval only runs on weekdays);
- the actions of the workflows every week, including the ones pinned to a commit SHA;
- the Python packages of the Robot Framework tests ([`tests/robot/requirements.in`](tests/robot/requirements.in) and its lock `requirements.txt`, made by pip-compile) every week.

Packages that release together come in one pull request: the `capacitor` group (`@capacitor/*`), the `jest` group (`jest`, `jest-environment-jsdom`) and the `robotframework` group (`robotframework`, `robotframework-seleniumlibrary`). Playwright is only `@playwright/test`, which brings the `playwright` library it shares its engine with, so it needs no group. A Dependabot pull request gets a Claude review of its release notes (see the table above).

Each ecosystem has a cooldown of 3 days: Dependabot only proposes a version released at least 3 days earlier, so that a hijacked release is found and unpublished before it reaches the repository. Security updates don't wait for the schedule: Dependabot opens them as soon as an advisory is published.

Dependabot stops rebasing a pull request once another commit is pushed on it (a change of `overrides` for instance): rebase it by hand from then on, or comment `@dependabot recreate` to rebuild it from scratch, which drops the extra commit.

##### Secrets

| Secret | Where | Used by |
|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Actions **and** Dependabot secrets | the Claude Code workflows (a workflow started by Dependabot only receives the Dependabot secrets). Generate it with `claude setup-token` |
| `SONAR_TOKEN` | Actions secrets, and a GitLab CI/CD variable | the SonarCloud scans |
| `CONFLUENCE_USER`, `CONFLUENCE_API_TOKEN` | Actions secrets | `confluence.yml`: the email of the Atlassian account and one of its API tokens with scopes, limited to the Confluence pages, for one year at most (see "Confluence publishing" below) |
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | Actions secrets | `azure-static-web-apps.yml`: the deployment token of the `swa-portfolio` Static Web App (`az staticwebapp secrets list -n swa-portfolio -g rg-portfolio`); reset it in the Azure portal if it leaks |
| `NETLIFY_BUILD_HOOK` | Actions secrets | `netlify-build.yml`: the URL of the build hook of branch `main` (Netlify: Project configuration > Build & deploy > Continuous deployment > Build hooks); it can only start a build, and a new hook replaces a leaked one |
| `JIRA_API_TOKEN` | Actions secrets | `jira.yml`: an API token with Jira scopes of the same Atlassian account, for one year at most (see "Jira token" below) |

##### Confluence publishing

`confluence.yml` publishes into the Confluence space `PORTFOLIO` of the Atlassian site (Free plan), under its home page `Portfolio Home`. To set it up again, or to renew the token before it expires:

1. **The token**: on [id.atlassian.com](https://id.atlassian.com/manage-profile/security/api-tokens), **Security → Create and manage API tokens → Create API token with scopes** (not the plain API token, which can do everything the account can, Jira and administration included):
   - a name (`GitHub Actions Portfolio Confluence`) and an expiry date, one year at most;
   - the app **Confluence**;
   - only these granular scopes: `read:space:confluence` (the space and its home page), `read:page:confluence` and `write:page:confluence` (finding, creating and updating the pages), `read:attachment:confluence`, `write:attachment:confluence` and `read:content-details:confluence` (the PNG images that mark renders from the Mermaid diagrams of README.md and attaches to its page: the upload only exists in the v1 API, which asks for both scopes), `read:label:confluence` (the labels of a page), `read:content.property:confluence` and `write:content.property:confluence` (the appearance of a page).
2. **Where it goes**, never in the repository:
   - the Actions secret, which the workflow reads: in a terminal of your own, `gh secret set CONFLUENCE_API_TOKEN -R nicoboga4075/Portfolio`, then paste the token when asked (never with `--body`, which leaves it in the shell history), or **Settings → Secrets and variables → Actions → New repository secret** on GitHub. The secret `CONFLUENCE_USER` holds the email of the Atlassian account that created the token;
   - the user environment variable `CONFLUENCE_API_TOKEN` of the machine, for a local script or a Claude Code session that reads the pages, typed in a PowerShell of your own so that the token stays out of the history: `$t = Read-Host -AsSecureString 'Confluence token'; [Environment]::SetEnvironmentVariable('CONFLUENCE_API_TOKEN', [Net.NetworkCredential]::new('', $t).Password, 'User')`. Only the terminals and sessions opened afterwards see it; renewing the token means setting both again.
3. **The variables**: a scoped token only works through the Atlassian gateway, not through the address of the site, so `CONFLUENCE_BASE_URL` is `https://api.atlassian.com/ex/confluence/<cloud id>`, the cloud id being the `cloudId` that `https://<site>.atlassian.net/_edge/tenant_info` returns; `CONFLUENCE_SPACE` is `PORTFOLIO` and `CONFLUENCE_PARENT` is `Portfolio Home` (`gh variable set <name> --body "<value>"`).
4. **The check**: **Actions → Confluence → Run workflow**, then the five pages under `Portfolio Home`. A 401 means a wrong or expired token, a 403 a missing scope, which the error of mark names.

##### Jira token

The links between Jira and the repository need no token: the GitHub for Atlassian app (formerly GitHub for Jira, installed on GitHub as "Atlassian" with access to this repository only) links the commits, branches and pull requests through its own GitHub App authorisation (see CONTRIBUTING.md). A Jira token is only for a script or a workflow that reads or writes the tickets of the project `Portfolio` (key `PORTFOLIO`) itself (create a ticket, move it, comment): `jira.yml` uses one, and so can a Claude Code session. To create or renew it:

1. **The token**: on [id.atlassian.com](https://id.atlassian.com/manage-profile/security/api-tokens), **Create API token with scopes**, a name (`Portfolio Jira`) and an expiry date of one year at most, the app **Jira**, and only the classic scopes `read:jira-work` (projects, tickets, comments), `write:jira-work` (create and edit tickets, change their status, comment) and `read:jira-user` (the users, to assign a ticket); `read:jira-work` alone for a read-only use.
2. **Where it goes**, never in the repository:
   - for a workflow, the Actions secret `JIRA_API_TOKEN` (`gh secret set JIRA_API_TOKEN -R nicoboga4075/Portfolio` in a terminal of your own, the email being the secret `CONFLUENCE_USER`);
   - for a local script or a Claude Code session, the user environment variable `JIRA_API_TOKEN` of the machine, typed in a PowerShell of your own so that the token stays out of the history: `$t = Read-Host -AsSecureString 'Jira token'; [Environment]::SetEnvironmentVariable('JIRA_API_TOKEN', [Net.NetworkCredential]::new('', $t).Password, 'User')`. Only the terminals and sessions opened afterwards see it; renewing the token means running both again.
3. **The calls**: as for Confluence, a scoped token only works through the gateway, `https://api.atlassian.com/ex/jira/<cloud id>/rest/api/3/...`, in Basic authentication with the email of the account and the token; `GET .../rest/api/3/myself` checks it (401: wrong or expired token, 403: missing scope).
4. **The workflow**: the variable `JIRA_BASE_URL` (`gh variable set JIRA_BASE_URL --body "https://api.atlassian.com/ex/jira/<cloud id>"`) turns `jira.yml` on, and the secret can be filled from the environment variable without copying the token: `[Environment]::GetEnvironmentVariable('JIRA_API_TOKEN', 'User') | gh secret set JIRA_API_TOKEN -R nicoboga4075/Portfolio`. Its ticket can be checked by hand with the JQL `project = PORTFOLIO AND labels = ci-failure`.

#### SonarCloud

The `sonar` job of GitHub Actions (`sonarqube-scan-action`) analyses every pushed commit of `main`. The `sonar-job` of GitLab CI first asks the GitHub API whether a Node.js CI run exists for its commit (same SHA on both remotes): if so it skips its analysis, so a late GitLab analysis never overwrites the state of `main` in SonarCloud nor creates a VERSION event that resets the new code, and waits (up to 20 minutes) for the GitHub `sonar` job to finish to take its verdict: it fails when that job failed (the quality gate included), was cancelled or timed out; only when GitHub has no run for the commit (or its API can't be reached) does GitLab analyse with `npx @sonar/scan`. Both send the same project version: `@sonar/scan` reads it from `package.json`, and the GitHub job passes `-Dsonar.projectVersion` read from `package.json` too, so SonarCloud keeps its "previous version" new code period across both.

#### Claude Code routine

A Claude Code routine (a scheduled cloud agent, managed at [claude.ai/code/routines](https://claude.ai/code/routines)) named **Portfolio weekly services report** runs every Monday at 08:00, Paris time (`CRON_TZ=Europe/Paris 0 8 * * 1`) with the Gmail connector. It clones the GitHub repository (the first host `origin` pushes to, so never behind GitLab) and emails the owner one report, in French, signed "Powered by Claude Code":

| Section | Source |
|---|---|
| Key figures | a verdict (no action, actions within 30 days, urgent actions) and the counts below |
| Code quality | SonarCloud: quality gate, ratings, coverage, duplication, lines, bugs, vulnerabilities, code smells, technical debt and last analysed commit, from the public SonarCloud API. Snyk: the **Snyk** rows of the [Vulnerability Disclosure Log](SECURITY.md#vulnerability-disclosure-log), with their criticity and status. npm: `npm audit` of `package-lock.json` by severity, each advisory matched with its row of the log (accepted risk, regression or new) |
| Gmail alerts | the emails of the last 7 days about an expiry, a quota, a pause, a failed payment or a required action of the services of the site (Netlify, Supabase, GitHub, GitLab, Google Cloud, Botpress, Calendly, SonarCloud, Anthropic, Snyk) |
| Tokens to watch | `GITHUB_API_TOKEN`, `SONAR_TOKEN`, `CLAUDE_CODE_OAUTH_TOKEN`, the fine-grained GitHub token of the dev machine (`GITHUB_PERSONAL_ACCESS_TOKEN`, read by the GitHub MCP server of Claude Code) and the GitLab token Git pushes with (`GITLAB_TOKEN`), whose expiry dates (never their values) it reads in `.github/token-expiry.json`, the two others staying in its prompt: some expire without any email, and an expired one breaks nothing visible on the site |
| All services | the role of each service on the site and its state |

The layout is fluid and stacks on a phone. It only reads the repository, Gmail and the SonarCloud API (`sonarcloud.io` is added to the allowed domains of the routine's cloud environment, whose default network access blocks it), and sends one email to the owner's own address; it never edits, commits or pushes. When `GITHUB_API_TOKEN`, `GITHUB_PERSONAL_ACCESS_TOKEN` or `GITLAB_TOKEN` is renewed, nothing is typed by hand: at the start of each Claude Code session, and right after a command Claude runs that can change a token (one naming a token variable, `git credential`, `git push`), the hook `.claude/hooks/token-expiry.mjs` asks the GitHub API (the `github-authentication-token-expiration` header, with the Netlify value read through the Netlify CLI and the user environment variable) and the GitLab API (`/personal_access_tokens/self`, with the credential Git pushes with) for their dates and writes them, never the values, to `.github/token-expiry.json`, to commit with the next change; a renewed `SONAR_TOKEN` or `CLAUDE_CODE_OAUTH_TOKEN` still goes to Claude Code, which updates the routine; a new Snyk finding shows up once it is logged in SECURITY.md and pushed.

#### GitLab CI

`.gitlab/.gitlab-ci.yml` runs on the `windows-local` runner in PowerShell, so only while the computer that hosts it is on: `setup` (runner status), `build` (`npm ci`, `npm run build`), `test` (`npm run lint:ps` and the Pester tests of `npm run test:ps` on the PowerShell that runs these scripts, with their JUnit report, then one job per framework, one after the other since the runner runs one job at a time: Jest, Playwright, Cypress and Robot Framework, each of the last two only while its tests exist, Robot Framework on the built site served by `serve-build.mjs`), `sonar` (`npx @sonar/scan` only when GitHub Actions doesn't analyse the commit, allowed to fail) and `teardown` (cleans the build folder). Before each job, `.gitlab/keep_awake.ps1` keeps Windows from sleeping until the job ends (a sleep in the middle of a job made its tests time out or its test server stop answering); it does not wake up a computer already asleep, whose jobs stay pending.

The file is not at the root, where GitLab looks by default: the project setting **Settings → CI/CD → General pipelines → CI/CD configuration file** is set to `.gitlab/.gitlab-ci.yml`.

##### Install the GitLab Runner

- The `gitlab-runner` will execute the pipeline on the local computer.  
- Download the `gitlab-runner.exe` `64bit version` file from [official website](https://docs.gitlab.com/runner/install/windows.html).  
- Place this file in `C:\GitLab-Runner\gitlab-runner.exe` *(you must rename the file)*.  
Open an administrator prompt *(otherwise the installation will work but you will have problems during the CI/CD)* and run the following commands :
- `cd C:\GitLab-Runner`
- `.\gitlab-runner.exe install` : Installation of the service gitlab-runner
- `.\gitlab-runner.exe start` : Start the service
- `.\gitlab-runner.exe register`: Registration of the runner
    - Enter the gitlab URL `https://gitlab.com/`
    - Enter the registration token. You can get it on `Project ==> Settings ==> CI/CD ==> Runners ==> Project runners`
    - Enter the name of the runner
    - Enter the runner executor : `shell`
- Then edit the file `C:\GitLab-Runner\config.toml` and make sure the file looks like below.  
```toml
concurrent = 1
check_interval = 0
shutdown_timeout = 0

[session_server]
  session_timeout = 1800

[[runners]]
  name = "<name>"
  url = "https://gitlab.com/"
  id = "<id>"
  token = "<token>"
  token_obtained_at = 2025-07-06T19:17:21Z
  token_expires_at = 0001-01-01T00:00:00Z
  executor = "shell"
  shell = "pwsh"
```

| Option | Meaning |
|---|---|
| `concurrent` | Most jobs run at the same time by all the runners of the file: `1` runs the jobs one after the other, which the stages of `.gitlab/.gitlab-ci.yml` expect |
| `check_interval` | Seconds between two requests to GitLab for new jobs: `0` keeps the default of 3 seconds |
| `shutdown_timeout` | Seconds the service waits for the running jobs when it stops, before ending them by force: `0` keeps the default of 30 seconds |
| `[session_server]` `session_timeout` | Seconds an interactive web terminal stays open after its job ends (default 1800, 30 minutes); unused here, since the session server only starts with a `listen_address` |
| `name` | Name of the runner shown in GitLab, given at `register` |
| `url` | GitLab instance the runner takes its jobs from |
| `id` | ID of the runner in GitLab, written by `register` |
| `token` | Authentication token of the runner, written by `register`: a secret, never committed or shared |
| `token_obtained_at` | Date the token was issued |
| `token_expires_at` | Date the token expires: `0001-01-01T00:00:00Z` means it never does |
| `executor` | How jobs run: `shell` runs them straight on this computer, with its installed tools (Node.js, Python, browsers), not in a container |
| `shell` | Shell of the `shell` executor: `pwsh` for PowerShell 7, `powershell` for Windows PowerShell 5.1, `bash` for a Linux runner |
- Check the runner exists and is valid with 
    - `.\gitlab-runner.exe list`
    - `.\gitlab-runner.exe verify`
    - `.\gitlab-runner.exe status`
- The service can be stopped with `.\gitlab-runner.exe stop`.
- `.\gitlab-runner.exe` can be replaced by `gitlab-runner` in commands, adding `C:\GitLab-Runner` to PATH in system environment variables.

##### Update the GitLab Runner

[`.gitlab/runner_update.ps1`](.gitlab/runner_update.ps1) updates the runner `windows-local` to the version it is given, with no default: run `.\.gitlab\runner_update.ps1 -Version <x.y.z>` with the [latest release](https://gitlab.com/gitlab-org/gitlab-runner/-/releases), between two pipelines, from a PowerShell opened as administrator at the root of the repository.
- The script downloads the new `gitlab-runner.exe` and checks its SHA-256 before stopping the service, then replaces the binary and starts the service again: `config.toml` and the registration are kept.
- The old binary stays in `C:\GitLab-Runner` as `gitlab-runner-<old version>.exe`, and the script puts it back by itself when the new version doesn't start.
- The runner must then show the new version and be online in **Settings → CI/CD → Runners** of the GitLab project.

#### Git hooks (Husky)

The repository has one shared git hook, [`.githooks/pre-commit`](.githooks/pre-commit), without Husky nor lint-staged: the `postinstall` of `package.json` points git at the folder (`npm run hooks:install`, `core.hooksPath`), so git no longer reads the hooks of `.git/hooks`. It blocks a commit in two cases, and `git commit --no-verify` skips it in an emergency:

- The commit changes `package.json` or `package-lock.json` and the `npm ci` of npm 10, the npm of the CI, refuses them (`npx npm@10 ci --dry-run`)
- `npm run lint` gives an error or a warning, for a commit made outside Claude Code only: inside it, the hooks of `.claude/settings.json` have just run the same lint

Husky would only add a dependency and a `HUSKY=0` in every CI for the same result. No local hook sees the commits made on GitHub (Dependabot, merged pull requests): the CI checks them.

#### Jenkins

The repository has no `Jenkinsfile`. Jenkins (Hudson until 2011) dates from a time when the git hosts had no CI of their own; GitHub Actions and GitLab CI now run every push here: GitHub Actions on Linux in the cloud, GitLab CI on the self-hosted Windows runner `windows-local`, which already covers what Jenkins is chosen for in companies, a CI that runs on one's own machine. A third pipeline would run the same steps a third time, and Jenkins would need a server of its own to install, update and secure, with its plugins, for no check the two others don't make.

#### Pull request bots

The repository uses no review or report bot besides Claude, SonarCloud and Dependabot. As a point of comparison, [beasties](https://github.com/made-in-common/beasties) (the critical CSS tool of `inline-critical.mjs`) runs a set of bots on every pull request, one per task (seen on 2026-12-23): its maintainers, volunteers short of time, receive pull requests from contributors they don't know, and the bots sort them before a person reads them. In this repository written by one person, whose only outside pull requests come from Dependabot, each of them would repeat a check that is already made:

| Bot on beasties | What it does there | What covers it here |
|---|---|---|
| [CodeRabbit](https://www.coderabbit.ai) | An AI review of each pull request: a summary of the change, inline comments, questions to the author | `claude-code-review.yml`, which also knows the rules of the project (CLAUDE.md, overrides, `allowScripts`, the issues to close or update) and reads the release notes of the Dependabot pull requests; SonarCloud and CodeQL for the quality and security of the code |
| [CodSpeed](https://codspeed.io) | Runs the benchmarks of the library and comments the performance gained or lost by the pull request | Nothing to benchmark: the site is no library. The Lighthouse audits of every page on the Netlify production build, and the `client-health` skill for the Web Vitals in production |
| [pkg.pr.new](https://pkg.pr.new) | Publishes an npm package of each pull request, installable before a release | The site is not an npm package (`"private": true`): the Netlify deploy preview of a pull request plays that part, the site built from its branch at its own address |
| [Codecov](https://about.codecov.io) | Comments the coverage of the tests changed by the pull request | SonarCloud, whose quality gate checks the coverage of the new code, with the 100 % Jest coverage of `collectCoverageFrom` |
| [Socket](https://socket.dev) | Flags a dependency added or updated that looks suspicious (install scripts, network or shell access, typosquatting, a new maintainer) | `allowScripts` of `package.json` (no install script runs unless allowed by name), the 3-day cooldown of Dependabot, `npm audit` and `npm audit signatures`, Trivy, and the Claude review of each Dependabot pull request |
| [Renovate](https://docs.renovatebot.com) | Updates the dependencies. Its `renovate.json` only extends `github>danielroe/renovate`, the preset its maintainer shares across all the repositories they maintain: one setting changed once for dozens of packages, where Dependabot needs a whole `dependabot.yml` in each repository. The preset fits a pnpm monorepo (`pnpm dedupe` after each update, the lockfile rewritten every week), keeps the pull requests few (every minor and patch update in one, on Mondays only, of releases at least 25 hours old) and follows their conventions (`chore(deps):` commits, exact versions for the dev dependencies, wider peer ranges); Renovate is also the habit of the Nuxt, UnJS and Vite projects their contributors come from | Dependabot: one repository, npm and no monorepo, so the shared preset, the main gain of Renovate for beasties, brings nothing; the groups and the 3-day cooldown are already set in `.github/dependabot.yml`, its pull requests get the `⬆️` prefix and the Claude review (overrides, `allowScripts`), which Renovate would not have. Renovate was tried and left out (pull request https://github.com/nicoboga4075/Portfolio/pull/594, closed 2026-12-11): the rest of the comparison is in the SCA row of [SECURITY.md](SECURITY.md#security-testing-coverage) |

CodeRabbit is free for public repositories: it would be worth a try only to compare its reviews with Claude's on a few pull requests, and would then be listed in the Security Best Practices of SECURITY.md with the other tools that read the code.

#### Bug trackers

The backlog of the repository is its GitHub issues, and Jira only holds the CI failures (`jira.yml`). [Bugasura](https://bugasura.io), a bug tracker and test management platform, was compared with both on 2026-12-31 from its public documentation, without an account or a trial project ([#611](https://github.com/nicoboga4075/Portfolio/issues/611)):

| | GitHub issues | Jira (Free) | Bugasura (Free) |
|---|---|---|---|
| Role here | The backlog | One ticket per CI failure on `main` | None |
| Limits | None that matters here | 10 users, 2 GB of files | Unlimited users, projects and bug reports, 50 GB |
| Link with the code | Native: `Closes #<n>`, pull requests, Dependabot | GitHub for Atlassian app, smart commits | GitHub integration that updates its issues from the commits; the direction of the sync and the import of GitHub issues are not documented |
| Claude Code | `gh` and the GitHub MCP server | API token with scopes | Open source MCP server (OAuth sign-in) |
| Test management | None | None without an app | Test cases, runs and requirements, AI generation: its real advantage |
| Data | With the code | Atlassian account | One more account, data in India and Singapore; CSV or JSON export |

Bugasura is left out: its advantage is the follow-up of manual test cases by a QA team, while the tests here are automated and versioned with the code (Jest, Playwright, Cypress, Robot Framework). It would add a third tracker to keep in step with the issues, for a repository written by one person. It would be worth a real trial for a project with manual test campaigns or several testers.

#### Authentication services

The site has no user accounts: its visitors read it without signing in, and the Google sign-in of the contact form only allows the e-mail to be sent from their Gmail account. [Clerk](https://clerk.com), a hosted service for sign-up, sign-in and user management, was tried on 2026-12-31 in a small Astro application outside the repository ([#619](https://github.com/nicoboga4075/Portfolio/issues/619)): sign-up, sign-in, sign-out and a page protected on the server work with its ready-made components. Its [free plan](https://clerk.com/pricing) covers 50,000 monthly retained users per application, without multi-factor authentication nor passkeys, and the user data is [hosted in the United States](https://clerk.com/security), with no choice of region.

The alternatives, none of them tried here:

- [Auth0](https://auth0.com) and [Firebase Authentication](https://firebase.google.com/docs/auth): hosted services comparable to Clerk
- [Better Auth](https://www.better-auth.com): an open source library, run in one's own application with its own database
- [Supabase Auth](https://supabase.com/docs/guides/auth): the most natural choice if the site needed accounts one day, since Supabase already holds the visit counter

### ☁️ Hosting alternatives

The site is static (Eleventy) with six Netlify functions (`article`, `cv`, `cv-check`, `env`, `rate-limit-cleanup`, `visit`), the headers of `_headers` (CSP, cache) and the redirects of `_redirects`. Netlify hosts it; each of the main clouds, and the French ones, could host the same site:

| Cloud | Static site | Functions | Headers and redirects | Notes |
|---|---|---|---|---|
| GCP | Firebase Hosting, or Cloud Storage and Cloud CDN | Cloud Run functions, behind Firebase Hosting rewrites | `headers` and `rewrites` / `redirects` of `firebase.json` | Free tier, the closest to the Netlify model (deploy previews as preview channels) |
| AWS | Amplify Hosting, or S3 and CloudFront | Lambda, behind Amplify or a function URL | Custom headers and rewrites of Amplify, or CloudFront Functions and response headers policies | The most asked for in job offers; S3 and CloudFront take the most setup |
| Azure | Static Web Apps | Azure Functions, managed by Static Web Apps (`api/` folder) | `globalHeaders`, `routes` and `responseOverrides` of `staticwebapp.config.json` | Free plan, and it generates its GitHub Actions deploy workflow |
| Scaleway | Object Storage with static website hosting, behind Edge Services (CDN, custom domain, HTTPS) | Serverless Functions (Node runtime), or Serverless Containers | No headers or rewrites file for a bucket: a Serverless Container (a small Node or Nginx server) serves the site with them, written from `_headers` and `_redirects` | French cloud, the data stays in the EU, functions billed per use |
| OVH | Web hosting, or Object Storage and its CDN | No managed functions like the others: a small Node app on a VPS (or a container on OVH AI Deploy) | `.htaccess` (Apache of the web hosting) | French host, the data stays in the EU |

What a move would take, whichever the cloud:

- **Build**: `npm run build` stays the same; only the publish step changes (the cloud's CLI or GitHub Action instead of Netlify's).
- **Functions**: `netlify/functions/*.mts` use the Web `Request` / `Response` API and `@netlify/blobs` for the rate limit: the handlers move as they are to Cloud Run functions, Lambda, Azure Functions or Scaleway Serverless Functions (each wraps them in its own signature), the rate limit goes to the cloud's own store (Firestore, DynamoDB, Table Storage, a Scaleway Serverless SQL Database), and the front-end calls their new path instead of `/.netlify/functions/<name>`.
- **Headers and redirects**: `_headers` and `_redirects` stay the source; a script in the manner of `gen-redirects.js` writes the cloud's config from them (`firebase.json`, `staticwebapp.config.json`, the Amplify rules, the server config of a Scaleway container or an `.htaccess`).
- **Secrets**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ENV_CLIENT_ID`, `SITE_RECAPTCHA_KEY` and `RATE_LIMIT_SALT` go to the cloud's secret manager (Secret Manager of GCP or of Scaleway, Secrets Manager or Parameter Store, Key Vault or the app settings, the environment of the OVH app), never into the repository.
- **The rest**: the domain's DNS, the Lighthouse audits of `netlify.toml`, the deploy previews and the build lock of the `netlify-ops` skill have no direct equivalent and would be rebuilt.

Netlify stays the host. Azure Static Web Apps is deployed next to it, as a second copy of the site, by the `azure-static-web-apps.yml` workflow:

| Azure resource | Name | What it holds |
|---|---|---|
| Resource group | `rg-portfolio` | Every resource below |
| Static Web App | `swa-portfolio` (Free plan, functions in East US 2) | The site, at https://blue-pond-016aacf0f.4.azurestaticapps.net |
| Storage account | `stportfolionbo` (France Central, Standard LRS) | The `videos` container (public read, CORS for the two hosts and `localhost:8888`) and the `ratelimit` table |

- **Deploy folder**: [`azure-stage.js`](azure-stage.js) copies the pages served by the rewrites of `_redirects`, the public folders (`images`, `css`, `js` without its tests, `fonts`, `docs/public`, `videos` for its subtitles only, `api`, `feed`) and the public root files into `.azure/` (git-ignored), with the `index.html` the deploy action requires at its root (a redirect to the home page, never served: `/` and `/index.html` redirect first), and fails when the build did not write one. On Netlify, `azure-stage.js` sits in the deploy root like the other build scripts, so `_redirects` answers a 404 for it. Nothing else of the repository is uploaded, so nothing has to be hidden as the `404!` rules do on Netlify. `npm run azure:preview` stages the preview build and serves it locally with the Static Web Apps CLI (see "Azure setup").
- **staticwebapp.config.json**: written into `.azure/` from `_redirects` (the `301` of `/`, the `200` rewrites of the pretty addresses, and a `404` on each page file so a page has one address) and `_headers` (`/*` as `globalHeaders`, the other paths as routes, the Netlify functions left out), with the 404 page for any unknown address.
- **Videos**: the Free plan holds 250 MB and the videos of `videos` weigh about 230 MB, too close to it with the rest of the site, so they are served from the `videos` container: the deploy folder points their `src` at `config.azure.videoBaseUrl` of `package.json` (`https://stportfolionbo.blob.core.windows.net/videos`, or `AZURE_VIDEO_BASE_URL`), and the Azure CSP adds that origin to `media-src`. A new or changed video is uploaded to the container too (`az storage blob upload`).
- **On Netlify, the videos stay in the repository** (`videos/`), compressed rather than hosted elsewhere: no third party, so no change of the CSP or the privacy policy, the same addresses, subtitles and posters. Each one stays under 50 MB (a Playwright test checks it; the command is in "Add a video" of CONTRIBUTING.md). `Bien_PasBien.mp4` went from 100 MB to 13 MB; the project videos, at 0.3 to 0.7 Mb/s, have little left to gain. The old versions stay in the git history: removing them means rewriting it, so a force push on two protected branches and every commit hash changed, and a clone can skip them with `git clone --filter=blob:none`.
- **Other ways to host the videos, not chosen**:
  - **Git LFS** keeps the videos out of the git history (a pointer in the repository, the file on an LFS server), which would spare the clones and the 100 MiB limit of GitHub and GitLab. It solves neither host's limit though: the deploy still holds the real files, so the 250 MB of the Free plan stay out of reach, Netlify and the GitHub Action would have to fetch the LFS files at build time, and both mirrors of `origin` would need their LFS copy. The free quotas (checked on 2026-12-04): GitHub Free includes 10 GiB of LFS storage and 10 GiB of LFS bandwidth a month, downloads counted against the owner, beyond which LFS is blocked until the next month with a $0 budget or billed otherwise; at 230 MB of videos fetched by each build of each push, about 45 builds a month would use up that bandwidth. GitLab.com Free allows 10 GiB per project, the repository and its LFS files together, beyond which the project turns read-only.
  - **YouTube or Vimeo** host and stream the videos for free, in every resolution: the pages would embed their player (an `<iframe>`) instead of `<video>`. It brings a third-party service into every project page: its domain in `frame-src` of the CSP and in SECURITY.md, the player loaded only once the visitor allows the third-party services of the consent banner (`youtube-nocookie.com` for YouTube still loads Google scripts), the subtitles of `videos/*.vtt` uploaded to the platform instead of read by `<track>`, and the platform's branding, thumbnail and suggestions in the player instead of the posters of `images/projects/pictures/`.
  - **Blob Storage** keeps `<video>`, the `.vtt` subtitles, the posters and the CSP model as they are, for a few cents a month: the trade made here.
- **Not on Azure yet**: the `article`, `cv`, `cv-check`, `env`, `rate-limit-cleanup` and `visit` functions (the blog articles, the contact form settings and the visit counter fail there, the CV keeps the date of `package.json`), and the JSON files of `/api/`, a path Azure keeps for its functions.

#### Azure setup

How the Azure copy was set up, to rebuild it from scratch (another subscription, a lost resource). Run the `az` commands in the [Azure Cloud Shell](https://shell.azure.com) (Bash), where the Azure CLI is installed and logged in, or locally after `az login`.

1. **Allow Static Web Apps on the subscription**: a new subscription has the `Microsoft.Web` resource provider unregistered, and the Static Web App creation then fails with `MissingSubscriptionRegistration`.

   ```bash
   az provider register -n Microsoft.Web --wait
   ```

2. **Create the resource group and the storage account**: the storage account name is global, 3 to 24 lowercase letters and digits (`az storage account check-name -n <name>`). West Europe refused new customers when this was set up (`RequestDisallowedByAzure`), so the account is in France Central.

   ```bash
   az group create -n rg-portfolio -l westeurope
   az storage account create -n stportfolionbo -g rg-portfolio -l francecentral --sku Standard_LRS --kind StorageV2 \
     --allow-blob-public-access true --min-tls-version TLS1_2 --https-only true
   ```

3. **Create the videos container, the rate limit table and the CORS rule**: the container lets anyone read a video (`--public-access blob`, no listing), and the CORS rule lets the two hosts and the local site read them.

   ```bash
   az storage container create -n videos --account-name stportfolionbo --public-access blob --auth-mode key
   az storage table create -n ratelimit --account-name stportfolionbo --auth-mode key
   az storage cors add --services b --methods GET HEAD OPTIONS --allowed-headers '*' --exposed-headers '*' --max-age 3600 \
     --origins https://nicoboga.netlify.app 'https://*.azurestaticapps.net' http://localhost:8888 --account-name stportfolionbo
   ```

4. **Upload the videos**: from a clone (or, in the Cloud Shell, after downloading them from the live site with `curl -O https://nicoboga.netlify.app/videos/<name>.mp4`), with a week of browser cache. Upload a new or changed video the same way: the Azure pages read every `videos/*.mp4` from the container.

   ```bash
   az storage blob upload-batch -d videos -s videos --pattern '*.mp4' --account-name stportfolionbo --auth-mode key \
     --content-type video/mp4 --content-cache-control 'public, max-age=604800' --overwrite
   ```

5. **Create the Static Web App** on the Free plan, without a source: the repository's own workflow deploys it. The region only places the managed functions (the pages are served from everywhere), and only `westus2`, `centralus`, `eastus2`, `westeurope` and `eastasia` take Static Web Apps; West Europe refused new customers here too, so it is East US 2. Its address is the `defaultHostname` of `az staticwebapp show -n swa-portfolio -g rg-portfolio`.

   ```bash
   az staticwebapp create -n swa-portfolio -g rg-portfolio -l eastus2 --sku Free
   ```

6. **Give the deployment token to GitHub**: print it in the Cloud Shell, then store it as the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret (`gh` asks for the value, so it never lands in the shell history); never paste it anywhere else.

   ```bash
   az staticwebapp secrets list -n swa-portfolio -g rg-portfolio --query properties.apiKey -o tsv
   gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN -R nicoboga4075/Portfolio
   ```

7. **Set the variables of the functions** in the app settings of the Static Web App (portal: **Settings → Environment variables**, Production), never in the repository: the storage connection string, read without showing it, then the variables of Netlify (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ENV_CLIENT_ID`, `SITE_RECAPTCHA_KEY`) the same way. `az staticwebapp appsettings list -n swa-portfolio -g rg-portfolio --query "keys(properties)" -o tsv` lists their names only.

   ```bash
   az staticwebapp appsettings set -n swa-portfolio -g rg-portfolio \
     --setting-names AZURE_STORAGE_CONNECTION_STRING="$(az storage account show-connection-string -n stportfolionbo -g rg-portfolio -o tsv)"
   ```

8. **Check locally**, with the [Static Web Apps CLI](https://github.com/Azure/static-web-apps-cli) (`npm install -g @azure/static-web-apps-cli`; its `keytar` install script, blocked by npm 12, is only needed by `swa login`, which this setup doesn't use): stage the preview build and serve it on http://localhost:4280 with the rewrites, headers and 404 of `staticwebapp.config.json`.

   ```bash
   npm run azure:preview
   ```

   That is `npm run build:preview`, `node azure-stage.js --from=.eleventy` and `swa start .azure` one after the other.

9. **Deploy**: every push to `main` runs `azure-static-web-apps.yml` once its Node.js CI is done, and deploys nothing when that CI failed, a test or the `sonar` job (the SonarCloud quality gate), a failed or unassigned macOS job of `cross-os` aside; then the `AZURE_DEPLOY` repository variable says what it does, as the Netlify settings do (the `netlify-ops` skill shows and changes it):

   | `AZURE_DEPLOY` | A push to `main` | As on Netlify |
   |---|---|---|
   | `production`, or unset | Builds and publishes to https://blue-pond-016aacf0f.4.azurestaticapps.net | Auto publishing |
   | `staging` | Builds and deploys to the `staging` preview environment (`https://blue-pond-016aacf0f-staging.<region>.azurestaticapps.net`), production left as it is | A locked published deploy |
   | `off` | Builds nothing | Stopped builds |

   ```bash
   gh variable set AZURE_DEPLOY --body staging -R nicoboga4075/Portfolio      # or production, off
   gh workflow run azure-static-web-apps.yml -f target=production -R nicoboga4075/Portfolio   # publish main by hand, whatever the variable
   gh workflow run azure-static-web-apps.yml --ref v2.1.0 -f target=production -R nicoboga4075/Portfolio   # restore an earlier version
   ```

   The Free plan holds 3 preview environments next to production; the deploy action reads `deployment_environment` though its `action.yml` does not list it, so the run shows an "Unexpected input" warning.

10. **Deploy without GitHub Actions**, only as a fallback when GitHub Actions is down: the Static Web Apps CLI (2.0.2 or later, 2.1.0 here) uploads the deploy folder from this machine with the deployment token, read from Azure into the shell for that one command, never written to a file. The production build can't run here (it compiles the pages in place over their sources), so the fallback stages the preview build: the same pages and minified HTML, without the critical CSS that `inline-critical.mjs` inlines on the production build. Pass `--env` every time, since `swa deploy` deploys to a preview environment by default.

    ```bash
    npm run build:preview && node azure-stage.js --from=.eleventy
    SWA_CLI_DEPLOYMENT_TOKEN="$(az staticwebapp secrets list -n swa-portfolio -g rg-portfolio --query properties.apiKey -o tsv)" swa deploy .azure --env production   # or --env staging
    ```

    The next production deploy of `azure-static-web-apps.yml` puts the production build back online.

11. **Get the alerts by email**, free: the security contact of Microsoft Defender for Cloud (its high severity alerts, to the address and to the owners, with no paid Defender plan) and an Azure Service Health alert (an incident, a planned maintenance or a health or security advisory on the subscription), through an email action group of `rg-portfolio`. The alert needs the `Microsoft.Insights` resource provider, unregistered on a new subscription. Azure emails the address once it is in the action group: nothing to confirm, but its unsubscribe link stops the alerts. The other Azure Advisor recommendations are left on purpose: the private access, virtual network rules, shared key and zone redundancy ones of the storage account would break the public videos or the functions to come for little gain, and the Microsoft Defender plans are paid.

    ```bash
    az security contact create -n default --emails <email> --alert-notifications "{state:On,minimal-severity:High}" --notifications-by-role "{state:On,roles:[Owner]}"
    az provider register -n Microsoft.Insights --wait
    az monitor action-group create -g rg-portfolio -n ag-portfolio-email --short-name portfolio --action email owner <email>
    az monitor activity-log alert create -g rg-portfolio -n service-health-portfolio --scope "/subscriptions/$(az account show --query id -o tsv)" --condition category=ServiceHealth --action-group "$(az monitor action-group show -g rg-portfolio -n ag-portfolio-email --query id -o tsv)"
    ```

Claude Code works on the Azure copy with the project skills (`netlify-ops`, "The Azure copy"; `/azure-prod`; `client-health --azure`; `third-party-apis`) and, installed at user level outside the repository, the [`azure-static-web-apps`](https://skills.sh/microsoftdocs/agent-skills/azure-static-web-apps) skill of `microsoftdocs/agent-skills` (an index of the Microsoft Learn pages), the [Microsoft Learn MCP server](https://github.com/MicrosoftDocs/mcp) (`https://learn.microsoft.com/api/mcp`, which reads them) and the [Azure MCP server](https://github.com/microsoft/mcp) (`@azure/mcp`, started with `--read-only` and `AZURE_TOKEN_CREDENTIALS=AzureCliCredential`, so it reads the resources with the `az login` of this machine and changes nothing). The [`azure-static-web-apps`](https://skills.sh/github/awesome-copilot/azure-static-web-apps) skill of `github/awesome-copilot` is left out on purpose: its GitHub Actions workflow and Static Web Apps CLI guide repeat what this repository already has, without the route order, the response overrides or the named preview environments, and one of its scenarios deploys with `swa deploy` from the machine, outside the production build; the Microsoft skill covers the same ground from the Learn pages. The `azure-functions` skill of `microsoftdocs/agent-skills` comes with the functions (issue #574).

The quotas (checked on 2026-12-04): the Free plan of Static Web Apps holds 250 MB per app (500 MB for all its environments) and 15,000 files, with 100 GB of bandwidth a month shared by the Free apps of the subscription and no overage (the deploy folder is about 48 MB and 381 files). The storage account is the only part billed: the 230 MB of videos cost about a cent a month at the usual Hot LRS price of around $0.02 per GB (the France Central price is on the Azure pricing calculator), the table next to nothing, and the first 100 GB a month leaving Azure for the internet are free for every customer, the videos included (then about $0.087 per GB in Europe and North America); the Static Web App is free. If the deployment token or the account key is ever shown or shared, renew it: **Manage deployment token → Reset** on the Static Web App (then step 6 again), **Access keys → Rotate key** on the storage account (then step 7 again).

### 📱 The two Android apps

`capacitor.config.js` makes two apps, which can be installed side by side:

| | Portfolio | Portfolio Dev |
|---|---|---|
| Icon | The plain avatar | The avatar with a red DEV sash |
| Site shown | The live site, or the online one named by `APP_SITE` | The local site of `npm run dev`, through `npm run adb:reverse` |
| Needs the computer | No, only the Internet | Yes, on, with the site running and the port forwarded |
| Used for | Visitors and testers | Checking a change before it is published |
| Android id | `com.nicoboga.app` | `com.nicoboga.app.dev` |
| Project | `android/prod` | `android/dev` |
| Sent through Firebase or Google Play | Yes | Never, it only shows a site of the computer |

The version doesn't tell them apart: both carry the one of `package.json`. On a phone, look at the name and the icon; from the computer, `adb shell pm list packages com.nicoboga` lists the ids installed.

#### The dev word of the day

What the apps have and a browser doesn't: a definition of the glossary of "Du voc de dev" as a notification every day, off until the visitor turns it on, at the time they choose, in a panel (`_includes/word-of-day.html`) under the presentation of the home page and in the footer of the others, which a "Word of the day" menu leads to in the app.

- `js/common.js` loads `js/word-of-day.js` only where Capacitor hands the page its [Local Notifications](https://capacitorjs.com/docs/apis/local-notifications) plugin; a browser gets a hidden panel and no script
- The build writes the words into `api/glossary_<lang>.json` (`articles/glossary-words.js`), and the phone keeps the notifications of the next 30 days itself, with no server: the first page opened each day sets them again, so they stop after 30 days without opening the app
- The alarms are inexact on purpose (`isExactNotification: false`), a few minutes late at times: the default of the plugin sends the visitor to a settings screen of Android; `android-version.js` drops its permission of exact alarms at each sync
- The plugin is in the app itself, so it takes a new version of it; the words, the panel and the script come from the site and must be published first. The Azure copy has no `/api/` files, so no word there

#### Browser, cable, Firebase or Google Play

The same live site can be installed in four ways. The last three install the Portfolio app, the first one the site itself:

| | Browser | Cable or Wi-Fi (`adb`) | Firebase | Google Play |
|---|---|---|---|---|
| What is installed | The site, as a web app (PWA) | A debug APK | A release APK | An APK Google Play makes from the AAB |
| Signed with | No key of ours | The debug key of the computer | The upload key | The app key held by Google |
| Install | Chrome menu › Install app | `APP_SITE=netlify npx cap run android` | The invitation sent by e-mail | The Play Store page |
| For | Any visitor | The developer | The invited testers | The testers, then anyone |
| New version of the app | None to install | By cable again | By hand, after a notice | By itself |
| Cookies and theme | Shared with Chrome | Kept by the app | Kept by the app | Kept by the app |
| Icon and name | From `site.webmanifest`, updated by Chrome | From `android/prod`, changed by a new install | From `android/prod`, changed by a new version | From `android/prod`, changed by a new version |
| Android features | Those Chrome gives a site | Capacitor plugins: the dev word of the day | Same as by cable | Same as by cable |
| Page inspected with `chrome://inspect` | Yes, as a tab of Chrome | Yes | No | No |
| State | Available | Available | In use since 2026-12-29 | Not published yet |

- A change published on the site shows in all four, with nothing to install again
- On screen the browser version and the app look the same: Chrome runs the first, the web view of the app the second, and both can be on the same phone
- Cable, Firebase and Google Play give the same app under three signatures: Android refuses one over another, so uninstall the first one before changing way (see "Between Firebase and Google Play")
- Portfolio Dev only comes by cable or Wi-Fi

### 📱 Android app release

The prod app (`com.nicoboga.app`) is sent in one of two formats:

| Format | What it is | Used for |
|---|---|---|
| APK (Android Package) | The app itself, the file a phone installs | Firebase App Distribution, an install by cable |
| AAB (Android App Bundle) | Everything needed to make the app, which no phone installs: Google Play makes from it, and signs, the APKs suited to each phone | Google Play |

Installing either app on a device for a test is in [CONTRIBUTING.md](CONTRIBUTING.md) ("To preview on a phone or a tablet").

**The upload key, once.** It signs every version sent to Google Play, which signs the installed app with its own key (Play App Signing). Create it outside the repository and keep a copy of the file and its password in a password manager; `keytool` asks for the password:

```bash
"$JAVA_HOME/bin/keytool" -genkeypair -keystore ~/portfolio-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

**Each version**, in Git Bash, with a JDK 21 in `JAVA_HOME` and `android/prod` created (`APP_SITE=netlify npx cap add android`, then its icon):

```bash
APP_SITE=netlify npx cap sync android
(cd android/prod && ./gradlew :app:bundleRelease)
"$JAVA_HOME/bin/jarsigner" -keystore ~/portfolio-upload.jks -sigalg SHA256withRSA -digestalg SHA-256 -signedjar ~/portfolio.aab android/prod/app/build/outputs/bundle/release/app-release.aab upload
"$JAVA_HOME/bin/jarsigner" -verify ~/portfolio.aab
```

- `APP_SITE=netlify` is written into the app by the sync: without it, the sync prepares the dev app instead
- The version comes from `package.json` and Google Play refuses a `versionCode` already sent: run `npm run release` first
- `jarsigner` asks for the password, where `npx cap build android` takes it on the command line and signs with SHA-1
- Check `targetSdkVersion` in `android/prod/variables.gradle` against the [level Google Play asks for](https://developer.android.com/google/play/requirements/target-sdk)
- Send `portfolio.aab` in the Play Console, in internal testing first; a personal account created after November 13, 2023 needs [a closed test with 12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) before production
- A new version is only needed for a change of the app itself, since it loads the published site

#### Firebase App Distribution

[Firebase App Distribution](https://firebase.google.com/docs/app-distribution) sends the prod app to a few testers without Google Play: free, no review, but each tester installs every version by hand. The app itself does not change: no Firebase SDK and no `google-services.json`.

**Once:**

- In the [Firebase console](https://console.firebase.google.com), create a project (Google Analytics is not needed), add the Android app `com.nicoboga.app`, skip its configuration file and SDK steps, then open App Distribution, press Get started and create a group of testers with the alias `testers`: their e-mail addresses stay in the console, never in the repository
- `npm install -g firebase-tools`, then `firebase login`
- The upload key above

**Each version**, in Git Bash. The Firebase App ID (`1:<number>:android:<id>`) is in the project settings; it is not a secret:

```bash
APP_SITE=netlify npx cap sync android
(cd android/prod && ./gradlew :app:assembleRelease)
APKSIGNER="$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)apksigner.bat"
"$APKSIGNER" sign --ks ~/portfolio-upload.jks --ks-key-alias upload --out ~/portfolio.apk android/prod/app/build/outputs/apk/release/app-release-unsigned.apk
"$APKSIGNER" verify -v ~/portfolio.apk
firebase appdistribution:distribute ~/portfolio.apk --app <Firebase App ID> --groups testers --release-notes "What changed (commit $(git rev-parse --short HEAD))"
```

- Firebase only shows the version of `package.json`, the same for every commit until the next `npm run release` (which also pushes): the commit in the release notes tells which code the app was built from, so build and send from the same commit, with nothing left uncommitted. It says nothing of the site shown, which is always the published one
- A change of the site alone needs no new version here: once published, close the app from the recent apps and open it again
- The last command e-mails the testers; a build stays available for 150 days and an invitation for 30
- Always an APK signed with the upload key: a debug APK can be debugged by anyone who holds the phone, and an `.aab` needs the Firebase project linked to Google Play
- `apksigner` comes with the Android SDK build tools, one folder per version: the command takes the latest one installed (`apksigner` without `.bat` on macOS and Linux)
- Android refuses an update signed with another key: uninstall the app first when going from the debug build of `npx cap run android`; between Firebase and Google Play, see below

#### Between Firebase and Google Play

The app, its id and its version stay the same; only the signature differs. Android updates an app only with the [same signing key](https://developer.android.com/studio/publish/app-signing), and Google Play signs with [its own key](https://support.google.com/googleplay/android-developer/answer/9842756) while the Firebase APK carries the upload key.

- **From Firebase to Google Play**: send the AAB to the Play Console and invite the testers again, since they are not carried over; each one uninstalls the Firebase app, then installs the one of Google Play (only the theme, the cookie choice and the offline pages are lost)
- **From Google Play to Firebase**: in the Play Console, Test and release › Latest releases and bundles, choose the version, then download its signed universal APK in the Downloads tab and send that file with `firebase appdistribution:distribute`; signed by Google Play, it installs over the Play version when its `versionCode` is not lower. An APK signed with the upload key needs an uninstall first
- **One key for both**: giving Google Play a key of our own avoids the uninstall, possible until the first release in open testing or production; not chosen, since a lost upload key can be reset but not a lost app key of our own, and Google advises two different keys
- **Developer verification**: Google asks that apps installed outside Google Play come from a [verified developer](https://developer.android.com/developer-verification), since September 30, 2026 in Brazil, Indonesia, Singapore and Thailand, and announced for the other countries in 2027: check it before sending an APK through Firebase then; an install by cable (`adb`) stays possible

### 📄 License
This project is licensed under [MIT License](LICENSE).
