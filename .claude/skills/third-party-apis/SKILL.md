---
name: third-party-apis
description: Reference of the third-party services the portfolio calls - Google API client, Google Identity Services and the Gmail API (contact form), reCAPTCHA v2, Calendly, Botpress, Google Analytics, Google Fonts, and on the server side Supabase, plus Azure (the Static Web Apps copy of the site, its videos in Blob Storage, the rate limit table) - with where each one is loaded, its settings and environment variables, its Content-Security-Policy origins in _headers, its pitfalls and its official docs. Use it before changing, upgrading, adding or removing a call to one of these services or a new third-party script, endpoint or embed, when the contact form, the captcha, the booking button, the chatbot, the analytics, or the visit counter break, or when a CSP violation names one of their hosts, even if the user doesn't say "API".
metadata:
  category: Library & API Reference
---

# Third-party APIs

These services are web APIs and hosted scripts, not npm packages: context7 knows little of them, so read their official docs (linked below) for the version the site uses.

## Rules for every service

- **CSP**: every origin a service loads a script, style, font, image, frame or request from has its entry in the `Content-Security-Policy` of `_headers`, in the right directive. `tests/playwright/page-health.browser.spec.js` opens every page with that policy and fails on a violation, a console error or an exception of the site: run it after a change (`npx playwright test tests/playwright/page-health.browser.spec.js`).
- **SECURITY.md**: a new service, origin or endpoint, or a removed one, goes in SECURITY.md (`update-docs` skill).
- **Secrets**: a key that must stay secret is read by a Netlify function only, never sent to the browser; `env` hands out only the variables of its `PUBLIC_ENV_VARS`. A new environment variable is set in Netlify and listed in "Environment and setup" of CLAUDE.md.
- **Loading**: a service the visitor may not use is loaded on demand (the contact scripts when the contact section is reached, Calendly on the first click, Botpress on the first click of its stand-in button), with a fallback when it fails to load.
- **Consent**: a third-party service that may set cookies loads only once the visitor allows the `services` category of the consent banner (`js/consent.js`): `whenConsented('services', load)` on a click (Calendly, Botpress), `hasConsent('services')` and the `consentchange` event for what loads by itself (the contact scripts, with the notice `#contact-consent` and its `data-consent-grant` button); a new service goes in that category, in `servicesText` of `_data/consent.json` and in the privacy policy. The tests store `{ services: true }` before each page (`storedConsent` of `tests/playwright/site.js`, the Cypress support file, `Open The Browser` of Robot).
- **Tests**: the browser specs and Cypress run offline from the third parties; a CSP violation fails them, a failed third-party request and its console line don't.

## Contact form: Google API client, Google Identity Services, Gmail API

- **Code**: `loadContactScripts`, `gapiLoaded`, `gisLoaded` and `sendEmail` of `js/modules/contact.js`.
- **How it works**: `gapi` (`https://apis.google.com/js/api.js`) inits the Gmail discovery document; Google Identity Services (`https://accounts.google.com/gsi/client`) makes a token client (`initTokenClient`) with the `ENV_CLIENT_ID` from the `env` function and the scope `https://www.googleapis.com/auth/gmail.send`; on submit, `requestAccessToken({ prompt: 'consent' })` asks the visitor's consent, then a `POST https://www.googleapis.com/gmail/v1/users/me/messages/send` sends the message as `raw`, base64url (`+` to `-`, `/` to `_`, no `=`).
- **Pitfalls**: the token stays in memory (`appGmailToken`), never in `sessionStorage` or `localStorage` (CodeQL alert fixed in the security log of SECURITY.md); CR and LF are stripped from the header fields (subject, sender name) against header injection; the consent is polled every 3 s for 2 minutes; a failed send offers a `mailto:` link, and on https a copy is posted to Netlify Forms.
- **Granted scopes (`include_granted_scopes`)**: `false` keeps the token to the scopes of this request (least privilege, a leaked token reaches less, contexts kept apart, the exact scopes a feature needs show in tests); `true`, the default and Google's advice for incremental authorization, merges every scope the account granted to the project before into one token (ask for the profile at sign-up, then a calendar or a drive when its feature is used, one token to manage). The form asks for one scope at send time and drops its token after the send, so `true` brings nothing here but a wider token, and it brought the unverified app screen: on the owner's account it added `analytics.readonly` and `cloud-platform`, granted through the "Google Analytics" desktop client of the same project `portfolio-nicoboga` (the Application Default Credentials of the analytics-mcp server), neither of them verified, although the app and `gmail.send` are. Keep `false` while the site asks for one scope; `true` would fit only if it came to ask for several Google scopes over the visit
- **CSP**: `script-src` `https://apis.google.com` `https://accounts.google.com`; `connect-src` `https://www.googleapis.com` `https://apis.google.com`; `frame-src` `https://accounts.google.com` `https://content.googleapis.com`.
- **Docs**: [token model of Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Google API client for JavaScript](https://github.com/google/google-api-javascript-client), [users.messages.send](https://developers.google.com/gmail/api/reference/rest/v1/users.messages/send).

## reCAPTCHA v2

- **Code**: `initCaptcha` and `enableSubmitForm` of `js/modules/contact.js`, loaded by `loadContactScripts` (`https://www.google.com/recaptcha/api.js?hl=<lang>&onload=initCaptcha&render=explicit`).
- **How it works**: an explicit `grecaptcha.render('captcha-check', ...)` with `SITE_RECAPTCHA_KEY` from the `env` function; the submit button stays disabled until `grecaptcha.getResponse()` is not empty.
- **Pitfalls**: the real key's domain allowlist excludes localhost, so under `netlify dev` (`CONTEXT === "dev"`) `env` hands back Google's public test key; the widget language follows the page (`hl`).
- **CSP**: `script-src` `https://www.google.com` `https://www.gstatic.com`; `frame-src` `https://www.google.com`; `style-src` and `img-src` `https://www.gstatic.com`.
- **Docs**: [reCAPTCHA v2](https://developers.google.com/recaptcha/docs/display), [test key](https://developers.google.com/recaptcha/docs/faq).

## Calendly

- **Code**: the `#calendly-cta` click handler and `CALENDLY_WIDGET` of `js/modules/home.js`; the booking URL is `config.calendly` of `package.json`.
- **How it works**: the widget's CSS and script are fetched on the first click only, then `Calendly.initPopupWidget({ url, color })` with the site's `--primary`; if the script fails, the booking page opens in a new tab.
- **CSP**: `script-src` and `style-src` `https://assets.calendly.com`; `frame-src` `https://calendly.com`; `connect-src` `https://calendly.com` `https://api.calendly.com`; `img-src` `https://calendly.com` `https://assets.calendly.com`.
- **Docs**: [Calendly developer docs](https://developer.calendly.com/).

## Botpress chatbot

- **Code**: `js/botpress.js`; the script addresses are `config.botpress` of `package.json`, written into the `botpress` meta by `_includes/base.njk`; the bot reads `api/articles.json`, `api/projects.json` and `api/experiences.json`, written by the build; `api/experiences.json` gives each experience its months, `ongoing`, and at the top the `current` companies and the `longest` job (`experience-period.js`), so the bot never needs those facts written in its instructions.
- **How it works**: `inject.js` is pinned to a version (`webchat/v3.x`) with its SRI hash (`config.botpress.inject.integrity`); the bot script (`config.botpress.bot`) has no hash, since Botpress regenerates it when the dashboard settings change, and is appended only once `inject.js` has run. The bubble is restyled inside Botpress's open shadow root, re-applied by an observer. On `webchat:initialized`, `updateUser({ data: { lang } })` sends the language of the page (`<html lang>`), which the instructions of the bot in Botpress Studio read as `{{user.data.lang}}`: the site cannot change those instructions. Just before, `config({ configuration: { botDescription } })` shows the welcome of `common.chatWelcome` (`_data/common.json`), which says the bot is an AI before the first message (AI Act, article 50): keep it.
- **Upgrading `inject.js`**: change `config.botpress.inject.src`, then its `integrity` (`curl -s <src> | openssl dgst -sha384 -binary | openssl base64 -A`, prefixed with `sha384-`), then check the bubble override still matches Botpress's class names (`.bpFabWrapper`, `.bpFabContainer`, `.bpFabIcon`).
- **CSP**: `script-src` `https://cdn.botpress.cloud` `https://files.bpcontent.cloud`; `connect-src` `https://cdn.botpress.cloud` `https://api.botpress.cloud` `https://webchat.botpress.cloud`; `img-src` `https://files.bpcontent.cloud`.
- **Docs**: [Botpress docs](https://botpress.com/docs).

## Google Analytics

- **Code**: `js/analytics.js`, added by the production build on Netlify only (`analytics` global of `.eleventy.js`: `CONTEXT === "production"`), with `config.analyticsId`; never add it elsewhere, and remove the snippet injection of the Netlify UI if any, or every visit counts twice.
- **Consent**: the banner of `_includes/consent-banner.html` (at the top of the body) and the Manage cookies button of `_includes/footer.html` (texts in `_data/consent.json`), run by `js/consent.js` on every page and build, its `analytics` checkbox only when `analytics.enabled`; `gtag.js` loads only once audience measurement is allowed (`hasConsent('analytics')`, the `consentchange` event), the choices are kept 6 months in `localStorage` (`consent`), the _ga cookies last 13 months (`cookie_expires`), a refusal sets `ga-disable-<id>` and deletes them. No Consent Mode: it would still send cookieless pings before consent. The privacy policy (`policy_*.html`) lists the cookies and durations: update it with any change.
- **CSP**: `script-src` and `img-src` `https://www.googletagmanager.com`; `connect-src` `https://region1.google-analytics.com` `https://www.google-analytics.com`.
- **Docs**: [gtag.js](https://developers.google.com/tag-platform/gtagjs). The GA4 data is read with the analytics MCP server (property of `nicoboga.netlify.app`).

## Google Fonts

- **Code**: none of the site, which hosts Poppins in `fonts/poppins/`: the Botpress script adds the Poppins stylesheet (its `fontFamily` setting) once the visitor opens the chat.
- **CSP**: `style-src` `https://fonts.googleapis.com`; `font-src` `https://fonts.gstatic.com`. The fonts are listed in SECURITY.md ("Fonts").
- **Docs**: [Google Fonts CSS API](https://developers.google.com/fonts/docs/css2).

## Server side: Supabase

Called by the Netlify functions, never by the browser, so they need no CSP entry for the call itself (`connect-src` still lists `https://api.github.com`, although no script of `js/` calls it: check nothing else does before removing it).

- **Supabase** (`netlify/functions/visit.mts`): `POST <SUPABASE_URL>/rest/v1/rpc/increment_visits` with `SUPABASE_ANON_KEY`, called by `initIndexPage` on the live site only (`https:`). The Supabase MCP server reads the project, read only. Docs: [database functions](https://supabase.com/docs/guides/database/functions).
- **CVDesignR** (`netlify/functions/shared/cv-dates.mts`): the public pages of `config.cvLinks`, read every day by the scheduled `cv-check`, which dates a CV when its text (the age left out) is not the one last seen (a hash in the Netlify Blobs store `cv-dates`); `cv` gives these dates to the home page, called by `updateCvDate` on the live site only. No API nor key: the page is read as a visitor gets it. Its pages also take `?hl=<locale>` (`?hl=fr_FR`, `?hl=en_US`; the short `fr` is ignored), left out of the links of the site on purpose: it only sets the language of the interface around the CV (tab title, description, share title, tooltip of the PDF button), otherwise the one of the visitor's browser, never the language of the CV, which its address sets; and `updateCvDate` finds the date of a CV by the exact address of its link, so a parameter there would leave the date of the build.
- The function starts with `isTrustedRequest`, answers with `jsonResponse` and sends every error through `internalError` (rule `netlify-functions.md`); its tests mock `fetch` in `tests/jest/netlify/`.

## Azure: the Static Web Apps copy, Blob Storage, Table Storage

A second copy of the site, next to Netlify, which stays the production host (README, "Hosting alternatives" and "Azure setup"; the legal notice and the privacy policy name it).

- **Code**: `azure-stage.js` writes `.azure/` from the production build (the public files, `staticwebapp.config.json` from `_redirects` and `_headers`, the `index.html` the deploy action asks for), `.github/workflows/azure-static-web-apps.yml` deploys it; `config.azure` of `package.json` holds the resource group, the Static Web App, its address (`url`, also the `azureUrl` global of the templates) and `videoBaseUrl`.
- **Static Web Apps** (`swa-portfolio`, Free plan): the deploy action uploads `.azure/` with the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret, to production or to the `staging` preview environment as the `AZURE_DEPLOY` variable says (`netlify-ops`). The first route that matches wins, and a route under a wildcard above it fails the deploy: `azure-stage.js` puts the longer header paths first. `/api/*` is kept for functions, where the build serves `api/*.json`.
- **Blob Storage** (`stportfolionbo`, container `videos`, public read): the videos of `videos/`, too large for the 250 MB of the Free plan; `azure-stage.js` points their `src` at `videoBaseUrl` on the Azure copy only. Its CORS rule allows `https://nicoboga.netlify.app`, `https://*.azurestaticapps.net` and `http://localhost:8888`: a new domain of the site goes there too.
- **Table Storage** (table `ratelimit`, `AZURE_STORAGE_CONNECTION_STRING` in the app settings of `swa-portfolio`): for the rate limit of the functions once they run on Azure (issue #574), as Netlify Blobs does on Netlify.
- **Not on Azure yet**: the `article`, `cv`, `cv-check`, `env`, `rate-limit-cleanup` and `visit` functions and Netlify Forms, so the blog articles, the contact form and the visit counter fail there until #574; `client-health --azure` lists them apart, not counted.
- **CSP**: the copy keeps the `_headers` policy, with `media-src` gaining the origin of `videoBaseUrl` (`allowVideos` of `azure-stage.js`); nothing changes on Netlify.
- **Docs**: [staticwebapp.config.json](https://learn.microsoft.com/azure/static-web-apps/configuration), [named preview environments](https://learn.microsoft.com/azure/static-web-apps/named-environments), [Blob Storage CORS](https://learn.microsoft.com/rest/api/storageservices/cross-origin-resource-sharing--cors--support-for-the-azure-storage-services), [quotas of Static Web Apps](https://learn.microsoft.com/azure/static-web-apps/quotas).
