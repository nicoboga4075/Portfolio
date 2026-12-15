---
name: run-portfolio
description: Runs the portfolio locally and drives it in a headless browser - starts npm run dev for a check by the agent or npm run dev:watch when the user keeps the site open (Eleventy preview build, rebuilt and reloaded on every saved change with dev:watch, mirrored between the open browsers with --sync; netlify dev with the functions, browser-sync on the port of [dev] in netlify.toml), waits for it, then opens pages, takes screenshots, reads the console errors and switches the language with driver.mjs (Playwright Chromium). With the optional argument phone-browser it serves the site to the Android phone or tablet plugged in (npm run dev:watch, npm run adb:reverse), keeps its screen on and opens the tab in Chrome on it; with apk it installs the Android app on it through the android-app skill; without one, on the computer. Use it when asked to run, start, launch, open, screenshot or smoke-test the site, on the computer or on a phone, to check a change in the real site rather than in the tests, or when the local site does not answer.
argument-hint: "[apk | phone-browser]"
metadata:
  category: Product Verification
---

# Run the portfolio

The site runs locally through `npm run dev` and is driven by `.claude/skills/run-portfolio/driver.mjs`, a Playwright Chromium script that opens pages, saves screenshots and prints their title, h1 and console errors. Paths below are relative to the repository root. Verified on the Windows dev machine (Git Bash and PowerShell).

## Arguments

One optional argument: `apk`, `phone-browser`, or nothing.

- Nothing: the site on the computer, as the rest of this skill says: the agent path below (`npm run dev`, then the driver), or the user's browser when they want to look themselves (see "Launch").
- `phone-browser`: the site in Chrome on the Android phone or tablet plugged in by USB or paired by Wi-Fi, reloaded after each saved change:
  1. The device: `npm run adb:devices` lists it as `device` (for `unauthorized`, no device or several devices, see step 1 of the `android-app` skill).
  2. The site: reuse a running `npm run dev:watch`; if `npm run dev` (`--once`) runs instead, stop it first (see "Stop") and start `npm run dev:watch` in the background, then wait until the site port answers 200 (see "Launch"). Add `-- --sync` (`npm run dev:watch -- --sync`) when the user wants the computer and the device in step (clicks, scroll and page mirrored by browser-sync, never the forms; the scroll lined up by section, or `--sync=percent` / `--sync=pixel` when asked); a running server without it is restarted only once they agree. Add `--adb` too for a device (`npm run dev:watch -- --adb`): it forwards the port again each time the device connects, so step 3 no longer has to be run again after each reset.
  3. The forward: `npm run adb:reverse`, then `adb reverse --list` lists `tcp:8888 tcp:8888` and `adb shell "curl -s -o /dev/null -w '%{http_code}' http://localhost:8888/en"` prints `200` from the device itself.
  4. The screen: keep it on while the device is plugged in, so it neither sleeps nor resets the USB connection, which drops the forward: note the current value of `adb shell settings get global stay_on_while_plugged_in` (0 by default) to put it back at the end, then run `adb shell svc power stayon usb` (the value becomes 2; `wireless` for a device paired by Wi-Fi that charges wirelessly, `true` otherwise) and wake the screen with `adb shell input keyevent KEYCODE_WAKEUP`; the user still unlocks it. That setting doesn't stop the screen from dimming at the end of the screen timeout: note `adb shell settings get system screen_off_timeout` (30000 on a Galaxy S23) and set it to `600000` (10 minutes) while the user tests, and put the noted value back at the end.
  5. The screen on the computer, when the user wants it: `scrcpy --stay-awake` (installed with winget, see "See the phone on the computer" in CONTRIBUTING.md), started in the background with `ADB` pointing at the adb of the Android SDK; it drops the forward, so run step 3 again once its window is open.
  6. The tab: `adb shell am start -a android.intent.action.VIEW -d "http://localhost:8888/en" -p com.android.chrome` opens the site in Chrome on the device (`com.android.chrome/...Main` then shows as the resumed activity of `adb shell dumpsys activity activities`). Tell the user it is open (reload once if the tab was open before), that `chrome://inspect` on the computer opens DevTools on that tab, and that the forward is lost each time the connection resets (sleep, cable, reinstall): when changes stop showing or the page says `ERR_CONNECTION_REFUSED`, run step 3 again.
- `apk`: the Capacitor app installed on the same device: run steps 1 to 4 of `phone-browser` (the screen kept on while the app is open), then follow the `android-app` skill from its step 3 (hidden files, icon, sync, build and install, the forward checked again after the install, the app's console).

For an iPhone or an iPad there is no adb, so neither `apk` nor `phone-browser` can apply: offer `npm run dev:live:watch` and its public `https://<name>.netlify.live` address in Safari ("An iPhone or an iPad" in CONTRIBUTING.md), started only once the user agrees.

## Prerequisites

`npm ci` done, the Netlify CLI installed globally, logged in and linked (see CLAUDE.md), and the Playwright browsers of the project installed (`npx playwright install`, again after a Playwright update unless `npm run playwright`, which downloads the missing ones first, has run since).

## Launch

Start the dev server in the background (Bash or PowerShell tool with `run_in_background`), never in the foreground: it never exits.

```bash
npm run dev
```

Pick the script by who looks at the site:

- `npm run dev` (`dev-watch.js --once`) for a check by the agent (driver, screenshots, a smoke test): one build, its JS minified as in production, nothing watched; a change of the sources shows only after a restart.
- `npm run dev:watch` when the user keeps the site open to change it (their browser, a phone or a tablet through `npm run adb:reverse`, or `npm run dev:live:watch` for an iPhone or an iPad, see "To preview on a phone or a tablet" in CONTRIBUTING.md): Eleventy rebuilds on every saved change and browser-sync reloads every open page, the phone's included, a few seconds later; the JS copied by a rebuild is not minified. Ask which one when the user wants to look at the site themselves, or switch to it (stop the `--once` server first, see "Stop") as soon as they open it on a device.

Both then start the same way: they regenerate `_redirects`, build the preview into `.eleventy/` (about 13 s), then start `netlify dev` on a free port (written to `.netlify/dev-proxy-port`) with its static server on `staticServerPort`, and only once `netlify dev` answers, browser-sync on `port` (both in the `[dev]` section of `netlify.toml`). `netlify dev` takes one to three minutes to answer and prints nothing meanwhile. Check once, then again later rather than in a tight loop:

```powershell
$dev = node -p "JSON.stringify(require('toml').parse(require('fs').readFileSync('netlify.toml', 'utf8')).dev)" | ConvertFrom-Json
try { (Invoke-WebRequest "http://localhost:$($dev.port)/en" -UseBasicParsing -TimeoutSec 10).StatusCode } catch { "DOWN: $($_.Exception.Message)" }
```

To see which ports are up and which process holds them:

```powershell
$proxy = Get-Content .netlify/dev-proxy-port -ErrorAction SilentlyContinue
Get-NetTCPConnection -State Listen -LocalPort (@($dev.port, $dev.staticServerPort, $proxy) -ne $null) -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, OwningProcess
```

## Drive it (agent path)

```bash
node .claude/skills/run-portfolio/driver.mjs
```

It reads the site port from `netlify.toml`, opens `en` and `en/blog`, then clicks FR in the language switcher of the English home page and checks that `html lang` is `fr`. One line per page, exit code 1 on an HTTP error, a console error or a failed switch:

```
/en -> http://localhost:<port>/en [200] title="Portfolio - Software Engineer - Nicolas BOGALHEIRO" h1="Nicolas BOGALHEIRO" errors=0 screenshot=reports\run\en.png
```

Other pages, another server, another screenshot folder:

```bash
node .claude/skills/run-portfolio/driver.mjs en fr/blog --base http://localhost:61704 --out reports/run/static
```

Screenshots land in `reports/run/` (git-ignored): open them with Read and look at them. For clicks or forms beyond this flow, the Playwright MCP tools (`browser_navigate`, `browser_snapshot`, `browser_click`, `browser_take_screenshot`) work against the site port too; their screenshots must stay under the repository (`.playwright-mcp/`), a path in the scratchpad is refused.

## Without netlify dev

When only the pages matter, serve the last preview build with `tests/serve-build.mjs` (no Netlify function) and point the driver at it:

```bash
node tests/serve-build.mjs --port-file reports/run/port.txt &
node .claude/skills/run-portfolio/driver.mjs en fr/blog --base http://localhost:$(cat reports/run/port.txt) --out reports/run/static
```

Expect exit code 1 there: the functions are missing, so the pages that call one log a 404, and the blog h1 stays empty (the `article` function fills it).

## Human path

`npm run dev:watch` (see "Launch"), then the site port opens in the browser once `netlify dev` answers, and every saved change reloads it; `npm run dev` for a single look.

## Stop

Find the processes by their command line, then stop `node dev-watch.js` and the `netlify-cli\bin\run.js dev` it started (`taskkill /PID <pid> /T /F`):

```powershell
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'netlify|dev-watch|eleventy' } | Select-Object ProcessId, CommandLine | Format-List
```

After `phone-browser` or `apk`, once the user is done with the device: put the screen setting back (`adb shell settings put global stay_on_while_plugged_in <the value noted at step 4>`, 0 by default, and `adb shell settings put system screen_off_timeout <the value noted at step 4>`) and remove the forward (`npm run adb:unreverse`).

## Gotchas

- Pass the page paths without their leading slash (`en/blog`, not `/en/blog`): Git Bash rewrites `/en` into `C:/Program Files/Git/en` before node sees it, and the driver navigates to `http://localhost:<port>C:/Program Files/Git/en`. The driver adds the slash itself.
- Silence from `netlify dev` for two or three minutes is normal, not a hang: the log stops at `[11ty] Copied … Wrote 36 files` until browser-sync starts.
- Never run `npm run build` or plain `npx eleventy` to get a build: they overwrite the source pages.
- `npm run dev` may already be running from another session: check the site port first and reuse it rather than starting a second one.

## Troubleshooting

- `Driver error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:<port>/en`: the site is not up yet, or `npm run dev` is not running. Check the port again in a minute.
- `Driver error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL` with `C:/Program Files/Git` in the URL: a path passed with its leading slash from Git Bash (see Gotchas).
- `net::ERR_UNSAFE_PORT`: Chromium refuses some ports (1, 6000…): use another one.
