# Contributing to Portfolio

Thank you for your interest in contributing to this portfolio.

## Getting Started

This repository is public, but external contributions are not open: opening issues and pull requests and commenting are limited to collaborators (GitHub interaction limits, renewed every six months). To report a vulnerability, follow [SECURITY.md](SECURITY.md#reporting-a-vulnerability).

## Development Workflow

This project uses multiple Git remotes to manage code across GitHub and GitLab and is deployed via Netlify.

### Git Remotes

- `github`: Points to the GitHub repository (fetch and push).
- `gitlab`: Points to the GitLab repository (fetch and push).
- `origin`: Configured to fetch from GitHub, but push to both GitHub and GitLab simultaneously.

### Common Git Commands

| Action                              | Command                    | Remote                       |
|-------------------------------------|----------------------------|------------------------------|
| Fetch latest changes                | `git fetch <remote>`       | `github`, `gitlab`, `origin` |
| Pull latest changes (fetch + merge) | `git pull <remote> main`   | `github`, `gitlab`, `origin` |
| Push changes to GitHub              | `git push github main`     | `github`                     |
| Push changes to GitLab              | `npm run mirror-git`       | `gitlab`                     |
| Push changes to both at once        | `git push origin main`     | `origin`                     |
| List all remotes                    | `git remote`               | `github`, `gitlab`, `origin` |
| List all remote actions             | `git remote -v`            | `github`, `gitlab`, `origin` |

### Deployment with Netlify

- Netlify is connected to the GitHub repository only.
- Every push to the `main` branch triggers an automatic build and deployment on Netlify **if build status is not set to Stopped and if "Lock auto-publishing" is not enabled**. Netlify runs `npm run build` and publishes the repository root. If the live site doesn't show the last commits, check *Deploys* in Netlify: no deploy, a failed build or locked auto-publishing.
- Netlify doesn't wait for the CI of GitHub Actions: while the builds run, a push goes online even if its Node.js CI fails. To publish only a commit whose CI passed, keep the builds stopped and publish with the `netlify-prod` skill of Claude Code (`/netlify-prod`), which checks the Node.js CI of the commit first and stops if it failed.
- Netlify does not receive code via Git commands directly, but via repository integration.
- Netlify automatically serves `index.html` when you visit a directory URL ending with a slash (e.g., /fr/ serves /fr/index.html). It also serves .html files when the extension is omitted in the URL, so /toto_fr will serve /toto_fr.html if that file exists. If a requested path does not match any file or redirect rule, Netlify serves the custom `/404.html` page if it is present in the site root. Otherwise, it displays its default 404 error page. Redirect rules in `_redirects` or `netlify.toml` are applied before this fallback behavior.
- Netlify builds run in a `Linux` (Ubuntu) environment. The shell used is `Bash`.
- "Pretty URLs" is set in `netlify.toml` (`[build.processing.html] pretty_urls = true`), not in the Netlify UI: the post processing drops `.html` and `index.html` from the internal links. The clean URLs themselves (`/en`, `/fr/blog`) come from `_redirects`. After a deploy that touches it, check the blog articles still load (`/.netlify/functions/article?filename=<slug>_<lang>.html` keeps its `.html`).
- The build also writes `api/articles.json` and `api/projects.json` (git-ignored, like `sitemap.xml` and the feeds): the articles and projects in every language, for the Botpress chatbot (an API call or its knowledge base, set up in Botpress Studio).
- Google Analytics (`js/analytics.js`) is only added to the pages by the production build on Netlify (`CONTEXT=production`): `npm run dev`, the preview build, deploy previews and branch deploys don't count visits. Don't add it again as a snippet injection in the Netlify settings, or every visit would count twice. It loads `gtag.js` only after the visitor accepts in the consent banner of `_includes/footer.html` (texts in `_data/consent.json`): keep it that way, nothing may be sent to Google before consent.

---

Make sure to push changes to the appropriate remote(s) depending on your workflow. 
- **For most cases, pushing to `origin` will update both GitHub and GitLab simultaneously**. It's possible to use directly `git push` in GitBash.
- To insure free mirroring between GitHub and GitLab:
  - If pushing was only on GitHub, use `npm run mirror-git` (`main` and the `v*` release tags) to synchronise the repo on GitLab.
  - If pushing was only on GitLab, use the following commands to synchronize the repo on GitHub:
    - `git fetch gitlab` (**do not use `git pull gitlab`**)
    - `git checkout main` if not already on main branch
    - `git rebase gitlab/main` to keep the same history (**do not use `git merge gitlab/main`**)
    - `git push --force github main` to overwrite history

In GitHub, the "Protect main" ruleset blocks force pushes and deletion of `main`; only the repository admin can bypass it (GitHub logs every bypass). In GitLab, when importing the repo, the `main` branch is set with labels `default` and `protected`. **Push force is not allowed by default in GitLab**.

### Local build, Lighthouse and mobile preview

| Need | Command |
|---|---|
| Build the site into `.eleventy/` without touching the sources, as the tests do (minified pages and scripts), with no server | `npm run build:preview` (never `npm run build`, the Netlify build that compiles the pages in place) |
| The Lighthouse scores on mobile, the form factor Google ranks with | `npm run lighthouse:mobile`, or `npm run lighthouse:mobile -- http://localhost:8888/en` for a local page after `npm run dev` |
| The Lighthouse scores on desktop, the preset of the Netlify plugin | `npm run lighthouse:desktop [-- <url>]` |
| The Netlify state, a build of `main` with or without cache | `npm run netlify:ops -- status`, `npm run netlify:ops -- build [--clear-cache]` (prints the plan, acts with `--yes`) |

The Lighthouse reports (HTML and JSON) go to `reports/lighthouse/`; they run in a headless Chrome installed on the computer. Netlify audits each production deploy on desktop only (`@netlify/plugin-lighthouse` in `netlify.toml`, after the deploy is live): the mobile scores come from `npm run lighthouse:mobile`.

To preview on a phone or a tablet (an Android tablet takes the same steps as an Android phone, an iPad the same as an iPhone):

- **Chrome device mode**: DevTools (F12), then the device toolbar (Ctrl+Shift+M) on `http://localhost:8888`, with phone and tablet profiles (iPad, Galaxy Tab); it sets the screen size and touch, not the engine of Safari.
- **The phone, once**: tap Build number 7 times (Settings › About phone, under Software information on a Samsung) to show the Developer options, then connect it to the computer in one of two ways. By USB: turn on USB debugging, plug the phone in and accept the "Allow USB debugging?" prompt (Always allow from this computer). By Wi-Fi, with no cable (Android 11 or later; before, `adb tcpip 5555` once by USB, then `adb connect <ip>:5555`, again after each restart of the phone): phone and computer on the same network, turn on Wireless debugging, tap Pair device with pairing code, run `adb pair <ip>:<port>` with the address and code it shows, then `adb connect <ip>:<port>` with the address of the Wireless debugging screen (it changes each time the option is turned on again). `npm run adb:devices` then lists the phone as `device`; `unauthorized` means the prompt is still waiting: unlock the phone to see it, else unplug and plug it in again, else tap Revoke USB debugging authorizations in the Developer options and plug it in again.
- **Forward the port**: `npm run dev`, then `npm run adb:reverse`, by USB as by Wi-Fi: the phone reaches the site of the computer on its own `localhost:8888`, the origin the functions, the OAuth client and reCAPTCHA accept. `npm run dev:watch` rather than `npm run dev` reloads the phone's tab a few seconds after each saved change, and `npm run dev:watch -- --sync` also mirrors the clicks, the scroll and the page between the computer and the phone (never the forms), to compare the two layouts at the same place: the scroll follows the section at the top of the screen and the share of it scrolled past, so both show the same place although the phone's sections are longer; `--sync=percent` (share of the whole page, browser-sync's own way) and `--sync=pixel` (same offset) are there for two browsers of the same layout. The forward is lost each time the connection resets (cable, sleep, USB mode, Wi-Fi), and `adb reverse --list` comes back empty: the tab then shows, with no error, the last page the service worker cached, so the changes seem never to arrive; run `npm run adb:reverse` again and refresh, or start the site with `npm run dev:watch -- --adb` (with `--sync` too if wanted), which runs `node adb-reverse.js --watch` beside it: it follows the devices with `adb track-devices` and forwards the port again to each one that connects, by USB or Wi-Fi, and to every device after the adb server restarts. `npm run adb:unreverse` stops the forward. With two devices plugged in (a phone and a tablet), `npm run adb:reverse` stops on `more than one device`: run `adb -s <serial> reverse tcp:8888 tcp:8888` for each serial of `npm run adb:devices`.
- **Keep the screen on**: a phone that sleeps can reset the USB connection and drop the forward. While it is plugged in, Stay awake in the Developer options keeps the screen on; from the computer, `adb shell settings get global stay_on_while_plugged_in` reads the setting (0 by default, off), `adb shell svc power stayon usb` turns it on for USB (value 2; `ac` and `wireless` for the other chargers, `true` for all of them), `adb shell input keyevent KEYCODE_WAKEUP` lights the screen (unlocking it stays by hand), and `adb shell settings put global stay_on_while_plugged_in 0` puts it back once done. It only keeps the screen from turning off: with no touch, Android still dims it at the end of the screen timeout (30 seconds on a Galaxy S23) and leaves it dim, so raise the timeout too while testing (`adb shell settings get system screen_off_timeout` for the current value, `adb shell settings put system screen_off_timeout 600000` for 10 minutes, the noted value put back once done). The screen can also dim under adaptive brightness, or when the phone heats up (charging at 100 % with the screen always on, battery past 40 °C), Samsung then capping the brightness. The battery log (`adb shell dumpsys battery`) also shows the short USB cuts of a worn cable or port (`usb:false` for a moment), each one dropping the forward. The `run-portfolio` skill (`/run-portfolio phone-browser` or `apk`) and the `android-app` skill set it and put the noted value back.
- **See the site in Chrome on the phone**: open `http://localhost:8888/en`, by hand or from the computer with `adb shell am start -a android.intent.action.VIEW -d "http://localhost:8888/en" -p com.android.chrome`; `chrome://inspect` on the computer opens DevTools and Lighthouse on the phone's tab.
- **See the phone on the computer**: [scrcpy](https://github.com/Genymobile/scrcpy) (`winget install --id Genymobile.scrcpy --exact` on Windows) shows the screen of the phone in a window of the computer and drives it with the mouse and the keyboard, by USB or Wi-Fi: `scrcpy --stay-awake` keeps the screen on while it runs. It ships its own adb: when its version differs from the one of the Android SDK, it restarts the adb server, so point it at the SDK one (`$env:ADB = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"` in PowerShell). Starting it also drops the forward of the site: run `npm run adb:reverse` after scrcpy, not before. With `npm run dev:watch -- --sync`, the computer and the phone then show the same place of the site side by side.
- **Another browser, Samsung Internet included**: the forward serves `localhost:8888` to every app of the phone, so the same address works there. A browser installed only in the Secure Folder of a Samsung runs as another Android user (150): adb can't open a page in it nor list its packages (`Shell does not have permission to access user 150`), so open the address by hand; whether the forward reaches the Secure Folder is not checked yet, and Chrome of the main profile stays the way to go if the page doesn't load there.
- **See the site in the Android app**: `npm run capacitor:sync`, then `npm run capacitor:run` (or `capacitor:open` for Android Studio) installs the app of `capacitor.config.js` (Android 7 or later, `minSdkVersion` of `android/variables.gradle`), which loads `http://localhost:8888`. Its icon comes from `assets/` (`icon-only.png`, and `icon-foreground.png` on `icon-background.png` for the adaptive icon, 1024 px each): `android/` is git-ignored, so after `npx cap add android` or on a new computer run `npx capacitor-assets generate --android` once, then `npm run capacitor:run` again. The app holds no copy of the site: without `npm run dev` (or `dev:watch`) and the forward, it shows the page the service worker cached, or an error page when there is none (`net::ERR_FAILED` just after an install, `net::ERR_CONNECTION_REFUSED` when the app is opened again later); a `capacitor:run` that reinstalls the app can drop the forward, so run `npm run adb:reverse` again and reopen the app. On Windows, a `capacitor:sync` that fails on `EPERM: operation not permitted` or a Gradle build on `Accès refusé` (access denied) means files of `android/` carry the hidden attribute, which Node and Gradle can't write over: clear it on the content of the folder (the folder itself can stay hidden) with `Get-ChildItem android -Recurse -Force -Attributes Hidden | ForEach-Object { $_.Attributes = $_.Attributes -band -bnot [IO.FileAttributes]::Hidden }` in PowerShell; git doesn't track the attribute.
- **The Android app without the computer**: `APP_SITE` picks, when the app is built, the site it loads instead of the local one: `netlify` (the production site), `netlify-staging` (the latest ready deploy of `main`, published or held back by a locked published deploy, by its own address `https://<deploy id>--nicoboga.netlify.app`, read through the logged-in netlify-cli), `azure` (the Azure copy, the unofficial production), `azure-staging` (its staging preview environment, what `AZURE_DEPLOY=staging` holds back) or any https address with no path, such as the tunnel of `npm run dev:live` (`https://<name>.netlify.live`, a new one each time) or the address of one given Netlify deploy (on its page in the Netlify app). On a Netlify deploy address other than the production one, `isTrustedRequest` refuses the calls of the page to the functions (visit counter, CV date, blog articles), which only trust the homepage of `package.json`, the local site and the tunnel; the Azure copy has no Netlify function either. In PowerShell `$env:APP_SITE = 'netlify'; npx cap run android`, in Git Bash `APP_SITE=netlify npx cap run android`: the app then needs no USB, no Wi-Fi debugging and no computer, 4G is enough, and shows that site as it is online, not the local changes; run `npx cap run android` again with no `APP_SITE` (or `APP_SITE=local`) for the local site. Both are the same app (`com.nicoboga.app`), so one replaces the other. Any other value stops the sync with the list of the accepted ones.
- **The Android app with no cable**: once installed, the app needs no USB, only the forward, which also runs over Wireless debugging (Android 11 or later, phone and computer on the same Wi-Fi). Pair the phone once with `adb pair <ip>:<pairing port>` and its code (see "The phone, once"), then each time: turn on Wireless debugging, `adb connect <ip>:<port>` with the port of its main screen (it changes each time the option is turned on again), `npm run adb:reverse`, and open the app, which reaches `localhost:8888` of the computer through the Wi-Fi with no change to `capacitor.config.js`. After a sleep, a change of network or a restart of the phone, `adb connect` and `npm run adb:reverse` again. Stay awake and `svc power stayon` only hold while the phone charges: on battery, keep the screen on longer with `adb shell settings put system screen_off_timeout 600000` (10 minutes, in milliseconds), after reading the current value with `adb shell settings get system screen_off_timeout` (30000 on a Galaxy S23) to put it back once done. scrcpy works over the same Wi-Fi connection, with a less fluid picture. On 4G, Wireless debugging is out (it needs the phone on a Wi-Fi network, the same one as the computer): the cable still works whatever network the phone uses, and with no cable the tunnel of `npm run dev:live:watch` (see "An iPhone or an iPad") opens the site in the phone's browser, not in the app, whose `server.url` stays `localhost`. Sharing the phone's connection with the computer puts both on one network, but Wireless debugging may refuse to start on a phone that is the hotspot rather than a client of a Wi-Fi (not tried yet). Pointing `server.url` at the address of the computer on the network (`http://192.168.x.x:8888`) instead would mean rebuilding the app and opening the Windows firewall, and loses the service worker (HTTPS or `localhost` only), the OAuth client and reCAPTCHA, which accept `localhost` only.
- **An iPhone or an iPad**: iOS has no adb, so no forward: `npm run dev:live:watch` (or `dev:live` for a single build) starts `netlify dev --live`, whose public `https://<name>.netlify.live` address, printed at start-up, opens in Safari from any network; `isTrustedRequest` lets this origin call the functions, which `http://<ip of the computer>:8888` from the same Wi-Fi can't (the blog article, the CV date and the visit counter go to `/404`). The tunnel reaches `netlify dev`, not browser-sync, so a rebuild needs a refresh by hand. Anyone with the address sees the local site while it runs: stop it after use. No iOS app: the project only has `@capacitor/android`, and an iOS build needs a Mac with Xcode.

### Windows, macOS and Linux

The project is developed on Windows, and its CI builds and runs the Jest tests on Linux, Windows and macOS and lints once, on Linux, since the lint gives the same result everywhere (`node.js.yml`), and the end-to-end tests on Linux (GitHub Actions) and Windows (GitLab runner), Playwright on macOS too. `npm run dev` finds the global netlify-cli next to `node.exe` on Windows and in `<prefix>/lib/node_modules` on macOS and Linux. The npm scripts are written for the three systems (Node scripts, no cmd.exe syntax); these need more:

| Scripts | Systems | Needs |
|---|---|---|
| `release`, `tag-version`, `push-all`, `rollback-reflog`, `test:sh` | all | bash: Git Bash on Windows |
| `lint:ps`, `test:ps` | all | PowerShell 7 (`pwsh`) with PSScriptAnalyzer, and Pester 5 for the tests |
| `lint:sh` | all | ShellCheck and actionlint on the PATH |
| `adb:*`, `capacitor:*` | all | the Android SDK platform tools (`adb`), Android Studio for `capacitor:open` |
| `azure:preview` | all | the Static Web Apps CLI (`swa`) installed globally |
| `kill` | all | stops every Node process of the user (`taskkill` on Windows, `pkill` elsewhere), not only those of the project |
| `simu:ci` | Windows only | an elevated Windows PowerShell, like the GitLab runner it simulates |

### Conventions

- **Commits**: start the message with the [gitmoji](https://gitmoji.dev) of the change, as the character itself (`🐛 Fix ...`, `✨ Add ...`, `📝 Update ...`), one per commit. See [CLAUDE.md](CLAUDE.md).
- **Comments**: single-line comments in every language, one per branch rather than a block above several branches.
- **Jira**: a ticket key of the Jira project `Portfolio` (key `PORTFOLIO`, `PORTFOLIO-12`) in a branch name, a commit subject or a pull request title links them to the ticket through the GitHub for Atlassian app, connected to this repository only (the GitLab for Jira Cloud app would do the same for GitLab, but it only links groups, not a personal project); the key goes after the gitmoji (`🐛 PORTFOLIO-12 Fix the visit counter`). [Smart commits](https://support.atlassian.com/jira-software-cloud/docs/process-issues-with-smart-commits/) move the ticket from the commit body (`PORTFOLIO-12 #done`, `PORTFOLIO-12 #comment ...`, `PORTFOLIO-12 #time 1h`). The GitHub issues stay the backlog of the repository until Jira is chosen as the only tracker.
- **Before a commit**: the git hook `.githooks/pre-commit` runs `npm run lint` (HTML, CSS, JS, the TypeScript type check, PowerShell and Bash) and blocks the commit on any error or warning; `npm ci` and `npm install` point git at it (`npm run hooks:install`: `git config core.hooksPath .githooks`), and `git commit --no-verify` skips it in an emergency. In a Claude Code session the hook of `.claude/settings.json` runs the same scripts and the git hook steps aside. The commits merged on GitHub skip both: the `lint-scripts` job of the CI lints them. `npm run lint:ps` needs PowerShell 7 and PSScriptAnalyzer (`Install-PSResource PSScriptAnalyzer -Scope CurrentUser -TrustRepository`), `npm run lint:sh` needs ShellCheck and actionlint (`winget install koalaman.shellcheck rhysd.actionlint` on Windows); their rules are in `.gitlab/PSScriptAnalyzerSettings.psd1` (every default rule but `PSAvoidUsingWriteHost`, since `Write-Host` is what takes the colours) and in ShellCheck at the warning level.
- **README.md and SECURITY.md**: after changing a vendored library, a dependency version, a font, a security setting or a security alert, run `npm run check:docs` (the `update-docs` skill lists what to update).
- **Articles and projects**: use the `new-article` and `new-project` skills, then `npm run check:content`.
- **Tests**: a Jest unit test of `js/` sits next to the module it tests (`js/analytics.js` → `js/analytics.test.js`); those of the Netlify functions go in `tests/jest/netlify/` (`visit.mts` → `visit.test.ts`), since Netlify deploys every file of `netlify/functions/` as a function; the integration and E2E tests, which test the built site or a whole script, go in `tests/<tool>/` (`tests/playwright/`, `tests/cypress/`, `tests/robot/`).

### Add a video (.mp4 only, < 10 min and < 100Mo)

- Record a video with Windows + Shift + S (Snipping Tool).
- Edit it possibly with `Movavi Editor`.
- Use `Microsoft Clipchamp` to generate subtitles thanks to IA and select the option 'Hide subtitles in video' while exporting to have a separated .srt file.
- Convert it with the command: `ffmpeg -i ${SRT_NAME}.srt ${SRT_NAME}.vtt`.
- Do the same for other languages, translating potentially with Microsoft Word.
- Open the video with `HandBrake` and select checkbox 'Optimized for the web' in Resume, button 'Clean' in Subtitles and uncheck 'Create markers' in Chapters.
- Export it with default quality (Fast1080p30).
- Mux subtitles (burn in) into the video with the command:`ffmpeg -i ${VIDEO_NAME}.mp4  -i ${VIDEO_NAME}_FR.srt  -i ${VIDEO_NAME}_EN.srt -map 0 -map 1 -map 2 -metadata:s:s:0 language=fra -metadata:s:s:1 language=eng -c:v copy -c:a copy -c:s mov_text ${NEW_VIDEO_NAME}.mp4` (for instance, for French and English).
- Open the video with `VLC Media Player`. Make sure in Advanced Preferences > Subtitles & OSD, 'Detect auto subtitles files' option is unchecked. Following the previous example, you should see only two tracks in Subtitles (Track 1 - French, Track 2 - English).
- In HTML, use .vtt files (as .srt files are in .gitignore) and the following element:
<video controls>
	  <track label="Français" kind="subtitles" srclang="fr" src="${RELATIVE_PATH_TO_FRENCH_SUBTITLES}.vtt">
	  <track label="English" kind="subtitles" srclang="en" src="${RELATIVE_PATH_TO_ENGLISH_SUBTITLES}.vtt" default>
	  <source src="${RELATIVE_PATH_TO_VIDEO}.mp4" type="video/mp4">
</video>
You may add the attribute default for one track so as to have automatically the matched subtitles when playing the video online. Avoid assign it to the same language track as the audio or the application language.

### Add a Robot Framework test

Follow [tests/robot/ROBOT_FRAMEWORK.md](tests/robot/ROBOT_FRAMEWORK.md): the folder layout, the suite template, the writing rules, the run commands and the list of the tests, where each new test is added.

### Test the PowerShell and Bash scripts

- **PowerShell** (`.gitlab/runner_status.ps1`, `.gitlab/runner_simulate.ps1`): [Pester 5](https://pester.dev) tests in `tests/powershell/*.Tests.ps1`, run by `npm run test:ps` (JUnit report in `reports/pester/junit.xml`). Install Pester 5 once with `Install-PSResource Pester -Scope CurrentUser -TrustRepository`: Windows only ships Pester 3.4. The tests mock what touches the computer (`Get-Service`, `Start-Service`, `Start-Sleep`, `Install-Module`, `Read-Host`, `ConvertFrom-Yaml`) and run the simulator in a temporary folder. They run on the GitLab Windows runner (`powershell-job`).
- **Bash** (`scripts/release.sh`, `tag-version.sh`, `push-all.sh`, `rollback-reflog.sh`, run by the npm scripts of the same names): [Bats](https://bats-core.readthedocs.io) tests in `tests/bash/*.bats`, with `bats-support` and `bats-assert` from npm, run by `npm run test:sh` (JUnit report in `reports/bats/`) in Git Bash on Windows. Each test runs the script in a temporary git repository whose origin is a local bare repository, with `npm` replaced by a stand-in (`tests/bash/helpers.bash`): nothing reaches GitHub, GitLab or this repository. They run in the `bats` job of GitHub Actions.
