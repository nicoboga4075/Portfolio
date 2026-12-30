---
name: android-app
description: Installs the Capacitor Android apps of the portfolio on a phone, a tablet or an emulator plugged in by USB or paired by Wi-Fi and checks they load their site - with the optional argument dev (the default, Portfolio Dev of the local site), prod [site] (Portfolio of the production site, or of netlify-staging, azure, azure-staging or an https address) or both - finds the device (device, unauthorized, several devices), its Android version, the local site of npm run dev:watch, clears the hidden attribute that breaks the sync and the Gradle build on Windows, regenerates the launcher icon when android/ was created again, syncs, builds and installs com.nicoboga.app.dev or com.nicoboga.app with npx cap run android, forwards the port with npm run adb:reverse, keeps the screen on while the app is open, then reads the app's console from logcat. For an iPhone or an iPad, it says why there is no iOS app and offers the site in Safari through the live tunnel instead. Use it when the user asks to install, run, launch, test, update or reinstall the Android app, the Capacitor app or the APK on their phone or tablet, when the app shows net::ERR_FAILED, net::ERR_CONNECTION_REFUSED (connection refused), a blank page, an old page or the default Capacitor icon, or when capacitor:sync or Gradle fails with EPERM or access denied, even if they don't say "Capacitor".
argument-hint: "[dev | prod [netlify | netlify-staging | azure | azure-staging | https://...] | both]"
metadata:
  category: Product Verification
---

# Install the Android app

`capacitor.config.js` makes two apps that sit side by side on a device (Android 7 or later): the dev app `com.nicoboga.app.dev` ("Portfolio Dev", project `android/dev`) of the local site, and the prod app `com.nicoboga.app` ("Portfolio", project `android/prod`) built with `APP_SITE` (step 5); below, `<package>` is the one installed. The dev app holds no copy of the site: its WebView loads `http://localhost:<port>` (the `port` of `[dev]` in `netlify.toml`, 8888), which `npm run adb:reverse` forwards from the device to the local site of `npm run dev:watch`. The user-side steps (developer options, USB or Wi-Fi pairing, iOS) are in "To preview on a phone or a tablet" of CONTRIBUTING.md; this skill is the agent's run. Paths are relative to the repository root. Verified on the Windows dev machine with a Samsung on Android 17 (Capacitor 8.6.3, Gradle 8.14.3).

## Arguments

| Argument | App | `APP_SITE` | Project | Steps |
|---|---|---|---|---|
| none or `dev` | Portfolio Dev, `com.nicoboga.app.dev` | none | `android/dev` | 1 to 7 |
| `prod` | Portfolio, `com.nicoboga.app` | `netlify` | `android/prod` | 1, 3, 4, 5, 7 (no local site, no forward) |
| `prod <site>` | Portfolio | `<site>`: `netlify`, `netlify-staging`, `azure`, `azure-staging` or an https address with no path | `android/prod` | as `prod` |
| `both` | Portfolio Dev, then Portfolio | none, then `netlify` | both | `dev`, then step 5 and 7 again for `prod` |

Any other value: say which ones exist and stop; `capacitor.config.js` stops on a wrong `APP_SITE` too. With `both`, the two Gradle builds run one after the other, never at once, and the daemon of the first one is stopped before the second (`./gradlew --stop` from `android/dev`). Before each build, read the free memory (`(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory` in PowerShell, in KB): under about 2 GB, say so and wait for the user, since a Gradle build takes 1 to 2 GB and a short machine stops the build or the background tasks.

## Rules

- An iPhone or an iPad gets no app: iOS has no adb, the project only has `@capacitor/android`, and an iOS build needs a Mac with Xcode and an Apple account. Say so, then offer the site in Safari through the public tunnel of `npm run dev:live:watch` ("An iPhone or an iPad" in CONTRIBUTING.md: refresh by hand, the local site is public while it runs), started only once the user agrees.
- Installing the app on the user's device is what they asked for; keeping its screen on while it is plugged in (step 2, put back at the end) goes with it; anything else on the device (uninstalling, clearing app data, revoking authorizations, opening another app) is asked first.
- A screenshot of the device (`adb exec-out screencap`) only while the app is in front and the screen is on (step 7): otherwise it captures the lock screen or another app, such as the user's mail. Delete one taken by mistake without opening it.
- The version of each app (Settings › Apps) is that of `package.json`: `android-version.js`, the `capacitor:sync:after` hook of `package.json`, writes it into the `build.gradle` of the project at each sync, `cap run` included, as `versionName` (2.1.0) and `versionCode = major × 10000 + minor × 100 + patch` (20100). An app showing 1.0 was built before the hook: install it again.
- Never edit `android/` by hand to change an app: it is git-ignored, so a change there lives on this computer only; an app id or name changed in `capacitor.config.js` only reaches a project created again (delete its folder, then `npx cap add android`, with `APP_SITE` for `android/prod`), since Capacitor writes them only when it adds the project. The icon comes from `assets/`, the settings from `capacitor.config.js`.

## 1. The device

```bash
npm run adb:devices
adb shell "getprop ro.build.version.release; getprop ro.build.version.sdk; getprop ro.product.model"
```

- `device`: go on. The API level (second line) must be 24 or more (Android 7).
- `unauthorized`: the "Allow USB debugging?" prompt is waiting on the device. Ask the user to unlock it and accept (Always allow from this computer), else to plug it in again, else to tap Revoke USB debugging authorizations in the developer options and plug it in again.
- Nothing listed: USB debugging is off, the cable only charges, or the Wi-Fi pairing was lost (`adb connect <ip>:<port>` again); see CONTRIBUTING.md.
- No device plugged in, or a model the user doesn't have: an emulator of Android Studio ("An emulator, with no device" in CONTRIBUTING.md); `emulator -list-avds` from `<sdk>/emulator` lists the virtual devices, `emulator -avd <name>` started in the background boots one (wait until `adb -s emulator-5554 shell getprop sys.boot_completed` answers 1), and adb lists it as `emulator-5554`. Ask before creating or deleting a virtual device.
- Several devices: pass `--target <serial>` to `npx cap run android` and run `adb -s <serial> reverse tcp:8888 tcp:8888` for each one, since `npm run adb:reverse` stops on `more than one device` (not tried yet with two devices plugged in).

## 2. The local site

The app needs the local site: reuse a running `npm run dev:watch` (or `npm run dev`), else start `npm run dev:watch` in the background as the `run-portfolio` skill says, and wait until `http://localhost:8888/en` answers 200 (one to four minutes of silence from `netlify dev` is normal). `dev:watch` rather than `dev`: the user keeps the app open, and browser-sync reloads it after each saved change. Start it as `npm run dev:watch -- --adb` when it isn't running yet: it forwards the port again each time the device connects (a reset, a sleep, a reinstall), so the app stops falling on `net::ERR_FAILED`.

Then keep the screen on while the app is open and the device plugged in, so it neither sleeps nor resets the USB connection, which drops the forward: note the current value of `adb shell settings get global stay_on_while_plugged_in` (0 by default) to put it back at the end, then run `adb shell svc power stayon usb` (the value becomes 2; `wireless` for a device paired by Wi-Fi that charges wirelessly, `true` otherwise) and wake the screen with `adb shell input keyevent KEYCODE_WAKEUP`; the user still unlocks it. That setting doesn't stop the screen from dimming at the end of the screen timeout: note `adb shell settings get system screen_off_timeout` (30000 on a Galaxy S23) and set it to `600000` (10 minutes) while the user tests, and put the noted value back at the end. A device paired by Wi-Fi with no charger: `stayon` only holds while it charges, so note `adb shell settings get system screen_off_timeout` and set it to `600000` (10 minutes) instead, and put the noted value back at the end (see "The Android app with no cable" in CONTRIBUTING.md).

## 3. Hidden files (Windows)

`capacitor:sync` failing on `EPERM: operation not permitted, open '...android\...'` or Gradle on `Accès refusé` (access denied) means files of `android/` carry the hidden attribute, which Node and Gradle can't write over. Clear it on the content of the folder (the folder itself can stay hidden), in PowerShell:

```powershell
Get-ChildItem android -Recurse -Force -Attributes Hidden | ForEach-Object { $_.Attributes = $_.Attributes -band -bnot [IO.FileAttributes]::Hidden }
```

Git doesn't track the attribute: `git status` stays clean. Check once before the sync rather than after a failed build: `(Get-ChildItem android -Recurse -Force -Attributes Hidden).Count` should be 0.

## 4. The icon

Each project keeps the launcher icon and the splash screen (`splash.png`, `splash-dark.png`: shown before Android 12, where Android 12 and later show the launcher icon on the theme colour) generated from `assets/`, the dev app from `assets/dev/` (the same avatar with a red DEV sash) (`icon-only.png`, `icon-foreground.png`, `icon-background.png`, the avatar of the site). After `npx cap add android` or on a new computer, a project has the default Capacitor icon (a blue cross) again: regenerate it, for `android/dev` and for `android/prod`.

```bash
npx capacitor-assets generate --android --androidProject android/dev --assetPath assets/dev
npx capacitor-assets generate --android --androidProject android/prod
```

Only `--android`: the PWA output is the one part of `@capacitor/assets` that loads `node-html-parser` (see its override in SECURITY.md), and the site has its own manifest.

## 5. Sync, build and install

```bash
npx cap run android --target <serial>                      # dev
APP_SITE=<site> npx cap run android --target <serial>      # prod, <site> netlify unless another one was given
```

First, the project of the app must exist: `android/dev` or `android/prod` missing (a new computer, a folder deleted), create it with `npx cap add android` (with the same `APP_SITE` for prod), then its icon (step 4). `cap run` syncs before it builds: it copies `assets/www/` (one blank page, the app loading its site from `server.url`) and writes `capacitor.config.json` into the project (an APK of hundreds of MB was built when the whole preview build was bundled: Gradle packages incrementally and keeps the room of the files removed, so delete `android/<dev|prod>/app/build` once and build again, about 4 MB); `cap run` builds `app-debug.apk` with Gradle (about 25 s, a few minutes the first time) and installs it (about 25 s). `--target` keeps `cap run` from asking which device (an emulator is `emulator-5554`). For prod, `netlify-staging` reads the latest deploy of `main` through the logged-in netlify-cli, and on a Netlify deploy address the functions refuse the page's calls ("The Android app without the computer" in CONTRIBUTING.md); `grep url android/<dev|prod>/app/src/main/assets/capacitor.config.json` shows the site built in. A reinstall drops the forward of the device while it stays connected: the watcher of `npm run dev:watch -- --adb` gives it back within 10 seconds, else run step 6 again. Pipe the output to a file of `reports/` and read its last lines: `√ Deploying app-debug.apk to <serial>` is the success line.

## 6. The forward

The install can reset the connection, and a reset drops the forward silently:

```bash
npm run adb:reverse
adb reverse --list
adb shell "curl -s -o /dev/null -w '%{http_code}' http://localhost:8888/en"
```

`tcp:8888 tcp:8888` listed and `200` from the device itself mean the app can reach the site. An empty list or `000` means the forward is gone: run `npm run adb:reverse` again. Check it again whenever the user reports a problem, before anything else: a lost forward is the cause of `net::ERR_FAILED` (no cached page yet, just after an install), of `net::ERR_CONNECTION_REFUSED` (nothing listens on the device's `localhost:8888`, the app opened again after the device slept) and of an old page with no error (the page the service worker cached).

## 7. Check the app

```bash
adb shell pidof <package>
adb shell dumpsys activity activities | grep -m1 ResumedActivity
adb shell dumpsys power | grep -m1 mWakefulness
adb logcat -d | grep -E "Capacitor/Console|Capacitor: " | grep -v Permissions-Policy | tail -20
```

- A pid and `<package>/.MainActivity` as the resumed activity: the app runs in front. Restart it with `adb shell am force-stop <package>` then `adb shell monkey -p <package> -c android.intent.category.LAUNCHER 1`.
- On the home screen, the icon of the dev app has the red "DEV" sash (`assets/dev/`, see "The DEV ribbon" in CONTRIBUTING.md) and the prod app the plain avatar; the pages show no ribbon. A dev icon with no sash was generated from `assets/`: run step 4 again, then `npx cap run android` (a launcher can keep the old icon until the app is reinstalled or the phone restarted).
- `mWakefulness=Awake`: the screen is on, a screenshot shows the app (`adb exec-out screencap -p > reports/run/app.png`, then Read it). `Dozing` or `Asleep`: the screenshot is black; ask the user to unlock the device and look.
- The console: a line loading `http://localhost:8888/js/...` shows the WebView reached the site. The four `Permissions-Policy header: Unrecognized feature` warnings (`usb`, `serial`, `hid`, `bluetooth` of `_headers`) are harmless: the WebView doesn't know these keywords.

## 8. Drive the WebView (optional)

A debug build lets DevTools into its WebView: forward its socket, then drive the page with Playwright, the app staying in front on the device (the user sees every step).

```bash
adb shell cat /proc/net/unix | grep -o "webview_devtools_remote_$(adb shell pidof <package> | tr -d '\r')"
adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>
curl -s http://localhost:9333/json
```

9333 is any free port of the PC, next to the 9222 Chrome uses by habit for its debugging port; `adb forward` fails on a taken one. Then `chromium.connectOverCDP('http://localhost:9333')` of Playwright, and the page of `browser.contexts()[0].pages()`: read the console and the requests, click, evaluate; `Network.emulateNetworkConditions` of a CDP session for offline. Remove the forward at the end (`adb forward --remove tcp:9333`). Never submit the contact form nor accept audience measurement in the prod app: the first sends a real message, the second counts a visit in Google Analytics. Checked on 2026-12-11 in the prod app: the consent banner, no Google Analytics before consent, the service worker and a page offline, reCAPTCHA, Google Identity Services, Calendly and Botpress (loaded from its hidden bubble, shown from 1024 px only) work; the Google and Calendly iframes log `requestStorageAccess: Permission denied`, harmless: the WebView has no prompt for the Storage Access API and turns the request down, while Capacitor already accepts third-party cookies (`setAcceptThirdPartyCookies` of `CapacitorCordovaCookieManager`), and the Gmail send of the form, tried by hand, works (Google opens its sign-in and consent in the web view).

## 9. Send the prod app to testers (Firebase)

Only when the user asks to send, share or distribute the app: no device is needed, the steps are in "Firebase App Distribution" of README.md. Build the unsigned release APK with `netlify` as `APP_SITE` unless another site was given (steps 3 and 4 first, and the free memory as before each build). The user runs the `apksigner sign` command in their own terminal, since it asks for the password of the upload key: never ask for it, nor read it from a file. Then check the signed APK (`apksigner verify -v`, and `aapt2 dump badging` for `com.nicoboga.app`, the version of `package.json` and no `application-debuggable`), and ask before `firebase appdistribution:distribute`, naming the version, the group and the release notes (with the commit the APK was built from): it e-mails every tester. Checked end to end on 2026-12-29: 2.1.0 signed by the user, sent to the `testers` group and installed on their phone.

## Stop

`npm run adb:unreverse` removes the forward, and `adb shell settings put global stay_on_while_plugged_in <the value noted at step 2>` (0 by default) lets the screen sleep again, and `adb shell settings put system screen_off_timeout <the value noted at step 2>` puts the screen timeout back. The app stays installed; uninstalling it (`adb uninstall <package>`) is asked first. Stop `dev:watch` as the `run-portfolio` skill says, only when the user is done.
