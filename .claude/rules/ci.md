---
paths:
  - ".github/**"
  - ".gitlab/**"
  - "netlify.toml"
  - ".nvmrc"
---

# CI and deployment

- Node.js is always an LTS: `.nvmrc` (22.23.4) for Netlify and the single-version jobs (`node-version-file: .nvmrc`), the `lts/<codename>` aliases in the build matrix, with the full versions and their dates in its comment. `devEngines` of `package.json` lists the same major versions and makes npm refuse any other, `npm run` included: add a new LTS there before the matrix or `.nvmrc` uses it.
- Every job declares the least `permissions` it needs (`contents: read` by default).
- A workflow change is described in the CI/CD section of README.md, and a security setting (permissions, secrets, rulesets) in SECURITY.md: run `npm run check:docs` (`update-docs` skill).
- `.gitlab/.gitlab-ci.yml` runs in PowerShell on the self-hosted Windows runner `windows-local`; its `sonar-job` only analyses a commit GitHub Actions doesn't, so the two never overwrite each other in SonarCloud.
- In `.gitlab/.gitlab-ci.yml` the runner fails the job when `$?` is false after a line, even for an error silenced by `-ErrorAction SilentlyContinue`: test the condition first (`if (Test-Path x) { Remove-Item x }`). PowerShell also drops a bare `--`: quote it to pass an option through npm (`npm run playwright '--' --workers=3`).
- `netlify.toml` holds the build, the dev ports and the production plugins; a page or function visitors see has its Lighthouse audit there. Any change on the live Netlify site goes through the `netlify-ops` or `netlify-prod` skill and asks first.
- Secrets live in the GitHub, Dependabot, GitLab and Netlify settings, never in a workflow file.
- The critical CSS is inlined by `inline-critical.mjs` (beasties), the whole stylesheets being asked for after the first paint (`data-href`, `loadDeferredStylesheets()` of `js/common.js`), then the stylesheets are minified by `minify-css.mjs` (lightningcss), which also drops the Bootstrap and Animate.css rules whose classes appear nowhere in the built pages and `js/` (a class put together in a script keeps its start whole, `'btn-' + name`, never its end alone), then `compress-articles.mjs` writes the brotli copy of each article that the `article` function sends, the last step of `npm run build`, on the production build only (`CONTEXT=production`): never run them on the sources, which the production build writes over. Never judge a fix of the build on a cached deploy: build without cache (`netlify-ops` skill).
- `subset-icons.mjs`, just before it and under the same condition, writes an Icomoon font and stylesheet with only the icons named in the built pages, `js/` and `css/`: an icon class is always written in full (`icon-star`), never put together in a script, or its icon is missing in production.
- `_redirects` is written by `gen-redirects.js` from `config` of `package.json` on every build and dev start: never edit it. `/docs/public/*` comes first with a `200`, ahead of the `404!` block that hides the source pages, the root config and scripts, `package.json` and the internal folders; `/404` answers a real 404 status.
