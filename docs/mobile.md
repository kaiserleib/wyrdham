# Mobile: PWA, devices, Capacitor, store release

The same `dist/` runs in three places: a browser tab, an installed PWA, and the Capacitor shell for iOS and Android. Platform services (storage, haptics, lifecycle, orientation, store) sit behind `src/platform/platform.ts`.

- **Web/PWA:** `createWebPlatform()` uses localStorage, `navigator.vibrate`, `visibilitychange`/`pagehide`, and the Screen Orientation API.
- **Native:** `createCapacitorPlatform()` in `src/platform/capacitor/` uses Preferences, Haptics, `App.pause`/`resume`, ScreenOrientation and SystemBars.
- **Selection:** `main.ts` awaits `selectPlatform()` (`src/platform/select.ts`) before anything subscribes to the platform. It checks `window.Capacitor?.isNativePlatform()`, which the native shell injects before any page script runs, and only then `import()`s the Capacitor code. The web entry chunk never contains Capacitor; it lives in lazy chunks that are not precached.

**The game's identity lives in one place:** `game.config.json` (slug, name, bundle id, publisher, site, theme color). `src/config.ts` and `tools/release/config.mjs` read it. `package.json`, `capacitor.config.ts`, `index.html` and `public/manifest.webmanifest` repeat the values because their loaders can't import it; `tests/pwa.test.ts` fails if they drift.

## Testing on a phone over the LAN (fastest loop)

```sh
npm run dev            # vite --host: prints a http://192.168.x.y:5173 "Network" URL
```

1. Open the Network URL on the phone (same Wi-Fi). All dev flags work: `?mute`, `?debug`, `?god`, `?t=90`, `?sandbox`.
2. Debugging:
   - **iOS:** Settings → Safari → Advanced → Web Inspector, then on the Mac use Safari → Develop → *your iPhone*.
   - **Android:** enable USB debugging and open `chrome://inspect` on the desktop. This also gives you DevTools' Performance panel *on the real device*.
3. The dev server has no service worker (on purpose: HMR). To test the PWA, use a production build:

```sh
npm run build && npm run preview   # vite preview --host, port 4173
```

**Gotcha:** service workers and "Add to Home Screen" need a secure context. `localhost` counts; `http://192.168.x.y` does **not**. For a real install test on a phone, use one of:
- an HTTPS tunnel (`npx cloudflared tunnel --url http://localhost:4173`), or
- any static host (`dist/` is fully relative, `base: './'`, so it works from a sub-path such as GitHub Pages).
- **Android only:** USB port-forwarding in `chrome://inspect` → Port forwarding `4173 → localhost:4173`, then open `http://localhost:4173` on the phone.

## PWA

- **Manifest:** `public/manifest.webmanifest`. Display is `fullscreen` (falling back to `standalone`), orientation `portrait`, and the background and theme colors are `themeColor`.
- **iOS meta** in `index.html`: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=black-translucent`, an opaque 180 px `apple-touch-icon`, `viewport-fit=cover` with zoom disabled. The game sits inside `env(safe-area-inset-*)` (`engine/display.ts` measures them with a probe element and letterboxes inside them).
- **Icons are rendered from the game's sprites in code** (`tools/pwa/icons.ts`, the PNG encoder in `tools/pwa/png.ts`). No image files are committed. Web set: 192 and 512 "any", 512 maskable (art inside the 80% safe zone), the 180 apple-touch-icon and a 32 px favicon. The dev server serves them from memory, and the build emits them. `renderScene()` draws the mead hall (`bld_hall`, hearth lit) in front of a round madder shield on meadow green: the game's own sprite, not a placeholder.
- **Service worker:** hand-written, about 50 lines (`tools/pwa/sw.js`); the build plugin (`tools/pwa/plugin.ts`) prepends the precache list.
  - **Precache list:** the `main` entry chunk, its static imports and CSS, `index.html`, the manifest and the icons. The dev tool pages and the lazy Capacitor chunks are left out.
  - **Versioning:** the cache name is a hash of the file list, the unhashed files' contents and the worker source. A new deploy installs a new worker, which calls `skipWaiting` and `clients.claim`, then deletes the old caches. The *next* launch runs the new version.
  - **Navigations** with any query string (`?seed=…`) are served from the cached `index.html`.
  - Lookups use `ignoreVary`: module scripts are CORS requests carrying an `Origin` header, so a server that sends `Vary: Origin` would otherwise never match and the game would boot to a black screen offline.
  - Registration is skipped in dev and inside the native shell (`registerServiceWorker()` in `select.ts`).

### Save durability on the web
The browser build keeps the save in `localStorage` (`wyrdham.save`, JSON, versioned by `SAVE_VERSION` in `src/meta/schema.ts`). It survives reloads, new tabs and new deploys. Things that can still lose it:
- **Safari / iOS (ITP):** script-writable storage is deleted after **7 days of Safari use without a visit** to the site. **Home-screen installs are exempt.** Tell iPhone players to install it.
- **Eviction under storage pressure** (all browsers). At boot the web build calls `navigator.storage.persist()` (`src/platform/web/persist.ts`, guarded, failures ignored).
- **Clearing site data / private windows.** Private windows fall back to an in-memory save for the session.

If the game has progress worth protecting on the web, port the export/import code screen: `../captain-blastroid/src/meta/transfer.ts` and `../captain-blastroid/src/ui/saveTransfer.ts`.

### Install
- **iOS Safari:** Share → Add to Home Screen. It launches without browser chrome.
- **Android Chrome:** ⋮ → Install app (or the install prompt). It launches fullscreen in portrait.

## Capacitor (iOS + Android)

`capacitor.config.ts`: `appId` (**permanent once a build is uploaded to a store**), `appName`, `webDir: dist`, SystemBars `hidden: true` with `insetsHandling: 'css'`, iOS `contentInset: 'never'`, and `includePlugins`, which lists the four plugins the native builds carry. `@capgo/native-purchases` is left out of it: nothing is sold, so neither build has StoreKit or Play Billing code (add it back there on the day the game sells something).

**The native projects are committed** (`ios/`, `android/`, generated with Capacitor 8 on 2026-12-20). They were made like this, and the launcher icons and splash are re-rendered the same way after any change to `tools/pwa/icons.ts`:

```sh
npm run build
npx cap add ios && npx cap add android
CAP_ASSETS=1 npm run build              # re-renders every launcher icon + splash PNG in place
npx cap sync
```

What was changed by hand after generating (`tests/pwa.test.ts` → "what the stores are told" holds most of it in place):
- **iOS** (`ios/App/App/Info.plist`): `UISupportedInterfaceOrientations` portrait only; `UISupportedInterfaceOrientations~ipad` keeps all four and there is no `UIRequiresFullScreen`, so the iPad rotates freely and the game letterboxes (App Review asks for it); `UIStatusBarHidden`; `ITSAppUsesNonExemptEncryption` false; `LSApplicationCategoryType` strategy games. `PrivacyInfo.xcprivacy` (no tracking, no collected data, UserDefaults reason `CA92.1`) is in the app target's resources. `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1, device family 1,2, deployment target iOS 15. No `DEVELOPMENT_TEAM` in the project: the team id comes from `.env.local` at export time.
- **Android**: `android:screenOrientation="portrait"` on the activity; `android:allowBackup="false"` and `res/xml/data_extraction_rules.xml` (no cloud backup, because the privacy policy says progress is on the device only; a phone-to-phone transfer still carries it); the window background is the theme colour (`res/values/colors.xml`), which is what shows in the strip beside the camera cutout; `versionCode 1`, `versionName "1.0.0"`, and the release `signingConfig` reading `RELEASE_*` from `android/local.properties` in `android/app/build.gradle`; `*.jks` and `*.keystore` ignored. Min SDK 24, target and compile SDK 36.

iOS uses Swift Package Manager (Capacitor 8 default; no CocoaPods needed). `CAP_ASSETS=1` rewrites the PNGs `cap add` created at their existing sizes (iOS AppIcon and splash imageset; Android mipmaps, adaptive foreground and `drawable*/splash.png`); the output is deterministic, so re-running it doesn't churn git.

### Everyday workflow
```sh
npm run build && npx cap sync          # copy dist/ + plugin config into both projects
npx cap run ios                         # pick a simulator/device
npx cap run android                     # pick an emulator/device
npx cap open ios | android              # open Xcode / Android Studio
```

### Native platform behaviour (`src/platform/capacitor/`)
| Service | Implementation |
|---|---|
| Storage | `@capacitor/preferences` (UserDefaults / SharedPreferences), because iOS can evict WKWebView localStorage. On first native launch, every `wyrdham.*` localStorage key is copied in once. Values already in Preferences win, and the marker key `wyrdham.migratedFromLocalStorage` records that it ran. |
| Haptics | `@capacitor/haptics` `impact({style: LIGHT/MEDIUM/HEAVY})`, rejections swallowed. Callers still check `settings.haptics`. |
| Lifecycle | `App` `pause`/`resume`. `pause` opens the pause menu in a run (`main.ts` → `GameScene.pauseNow`), pauses the loop, and flushes the save. `resume` resumes the loop without catch-up, and the pause menu stays up. |
| Orientation | `@capacitor/screen-orientation` `lock({orientation:'portrait'})`, with the native manifests as the real guarantee. |
| System bars | `SystemBars` (core in Capacitor 8) hidden at launch by config and again on every resume. |
| Android back | `App` `backButton` is mapped to a synthetic Esc: it pauses in a reign (and resumes from the pause menu), closes an overlay and goes back in menus. On the title screen, where there is nothing to go back to, `TitleScene.back()` calls `platform.leaveApp`, which is `App.minimizeApp()` on Android only: the app goes to the background still running, as Home does. `leaveApp` is absent on iOS and the web, so Esc on a keyboard there does nothing on the title. |
| External links | `openExternal()` (`src/platform/web/external.ts`) is `window.open(url, '_blank')`. Capacitor hands that to the system browser on both platforms. The only link is Settings → PRIVACY POLICY. |
| Store | `@capgo/native-purchases` behind `Platform.store` (`src/platform/capacitor/store.ts`): products, purchase, restore. Null on the web; `src/platform/web/devStore.ts` is a fake for dev. Nothing calls it, and the native half of the plugin is not in the 1.0.0 builds (`includePlugins`; see "In-app purchases"). |

### Toolchain
| | Needs |
|---|---|
| Xcode | A current Xcode with an iOS simulator. Simulator build: `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator -destination 'platform=iOS Simulator,name=<device>' -derivedDataPath ios/DerivedData build`. |
| Android SDK | Android Studio, or the command-line tools with `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`. Set `ANDROID_HOME`, or put `sdk.dir=…` in `android/local.properties` (gitignored). |
| JDK | Capacitor 8 / AGP 8.13 need **JDK 21**, and Gradle 8.14 can't run on a JDK newer than 24 (Homebrew's `openjdk` is 27: "Unsupported class file major version 71"). `tools/release/android.sh` defaults to Homebrew's `openjdk@21` (`brew install openjdk@21`); set `JAVA_HOME` to override. |

Record what was actually built and run, and on what, in this file as you go: "builds" and "ran on a device" are different claims.

### Built and run so far (2026-12-20, version 1.0.0, build 1)

Three kinds of claim, kept apart: **seen running** (on a simulator or an emulator, with a screenshot looked at), **only built**, and **not checked**. No real phone or tablet has run either app, and nothing has been uploaded to either store.

**iOS: seen running** (Xcode 26.6, iOS 26.5 simulators, a Debug simulator build from `xcodebuild … -sdk iphonesimulator`, installed and launched with `xcrun simctl`):
- **iPhone 17 Pro Max and iPad Pro 13-inch (M5):** the bundled build boots to the title screen (logo, REEVE, PLAY, HEIRLOOMS, RECORDS, SETTINGS, v1.0.0), on a cold launch and on a second launch. On the iPad in portrait it is letterboxed with bars at the sides and nothing is cut off.
- **The Dynamic Island, found and fixed.** In the first run the bundled build laid itself out as if the phone had no safe areas: the page's top border sat under the Dynamic Island. The page runs before the web view knows its insets, `env(safe-area-inset-*)` reads 0, and no resize event follows. `Display` (`src/engine/display.ts`) now watches its inset probe with a `ResizeObserver` and lays out again when the insets change. After the fix the title sits below the island and above the home indicator on both launches. This is in the web code, so it applies to an installed PWA too.
- **A first reign, on the iPhone simulator, in the dev build.** `simctl` cannot tap, so for one run the same shell was pointed at the dev server (`server.url` in a copy of the app's generated `capacitor.config.json`) and a throwaway page sent the taps as synthetic pointer events through the dev hooks: PLAY, MEADOWHAM, BEGIN THE REIGN, the first errand, a cot raised, the second errand, a farm raised beside the river, and the calendar then running from spring into autumn with a tithe paid. That shows the game drawing, taking input and keeping time in the iOS web view; it was the dev build of the same sources, not the bundled files. The bundled build has only been seen at its title screen.
- **No sockets.** `lsof -i` on the app's process showed none while the title was up. The web view's helper processes were not looked at.

**iOS: only built**
- **Unsigned Release archive** (`CODE_SIGNING_ALLOWED=NO archive`, the first step of `tools/release/ios.sh`) succeeds: `ios/App/build/App.xcarchive`, a 2.0 MB app, version 1.0.0 (1), bundle id `com.comedy302.wyrdham`, minimum iOS 15.0, portrait on iPhone and all four orientations on iPad, status bar hidden, no usage-description keys, `PrivacyInfo.xcprivacy` and the app icon in the bundle.

**iOS: not checked**
- **No signed export, no upload, nothing in App Store Connect or TestFlight.** This Mac has no App Store Connect key id or issuer id, so `ios.sh` past the archive, and every `asc-*.mjs` script, has never been run for this app.
- **Settings → PRIVACY POLICY in the iOS shell.** iOS ignores `window.open` from a synthetic event, so it needs a real tap. It is the same code path as the sibling apps', and it was seen working on Android (below). **Tap it on a device or in the Simulator by hand before submitting.**
- **A save surviving a relaunch on iOS.** After the driven run the app's UserDefaults held the `wyrdham.migratedFromLocalStorage` marker, so the Preferences bridge writes; no progress or setting was changed and read back. (Seen on Android.)
- **iPad landscape in the shell:** the simulator was not rotated. The same layout at 1376×1032 in Chromium letterboxes with bars at the sides (title, Settings and a reign); that is a web check.
- Audio, haptics, the pause on app switch, and anything past the title screen in the bundled build.

**Android: seen running** (JDK 21, AGP 8.13, SDK 36; emulator 37.2.12 headless with the `system-images;android-36;google_apis;arm64-v8a` image, Android 16, 1080×2400, system web view 133; the debug APK from `assembleDebug`, driven with `adb shell input`):
- **Boots to the title screen in portrait.** The canvas sits below the camera cutout, whose strip is the theme colour, and is drawn at four device px a pixel with black bars round it (1080 is not a whole multiple of 240); nothing is cut off. With the system rotation forced to landscape the display stayed in portrait.
- **A reign started by tapping:** PLAY, the shire map (Meadowham open, the other shires and the Wyrdmark locked), MEADOWHAM, the charter and BEGIN THE REIGN, Wuffa's first errand, a meadow plot, the build drawer, COT, RAISE (the cot stood and the folk cap went from 6 to 8), then the second errand.
- **Back button.** In a reign it opened the pause menu; again, it resumed. In Settings it closed Settings. **On the title screen it sent the app to the background** with the process still alive, and the app came back to the title when started again. It never killed the app.
- **A save survives force-stop.** HAPTICS was turned off, the app force-stopped and started again: Settings showed HAPTICS OFF, and `shared_prefs/CapacitorStorage.xml` held `wyrdham.save` with `"haptics":false`. A reign in progress is not saved (see "Known issues").
- **Settings → PRIVACY POLICY** started an `ACTION_VIEW` intent for the policy URL and Chrome came to the front.
- **No traffic recorded for the app.** After that session `dumpsys netstats detail` had no history for the app's uid, while Chrome's had megabytes. No packet capture was run, and the game has no text field, so the web view's autofill request that Sensible Stars found has nothing to set it off here; that was reasoned, not measured.
- **Installed package:** `versionName=1.0.0`, `versionCode=1`, min SDK 24, target SDK 36; permissions `INTERNET`, `VIBRATE` and AndroidX's own `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`.
- All of the above ran the build from before the safe-area change to `Display`. The final build, with it, was then installed on the same emulator for a shorter scripted run: the title, PLAY to a cot raised in Meadowham, and Back opening the pause menu, each looked at.

**Android: only built**
- `tools/release/android.sh` → `android/app/build/outputs/bundle/release/app-release.aab`, 3.1 MB, signed with the upload key (`jarsigner -verify`: "jar verified"; `keytool -printcert -jarfile`: `CN=302 Comedy LLC, O=302 Comedy LLC, C=US`, the SHA-256 under "Store release"). `bundletool` is not installed, so the bundle itself was not turned into APKs and installed: what ran in the emulator was the debug APK of the same sources.

**Android: not checked**
- No real Android phone or tablet, and no tablet emulator. Audio and haptics (the emulator ran without audio). The pause on app switch. A whole reign to its judgement.

**The web build and the store images**
- `npm run build`, `npm run test`, `npm run lint` and `npm run e2e` pass (2026-12-20; the first full e2e run had one failure, the jump to the last Yule on the iPhone profile, which passed alone and in a second full run while other builds were loading this Mac). The e2e suite, in headless Chromium at two phone sizes, taps through the menus, raises buildings, proclaims a doom, pauses, and reaches the judgement from a jump to the last Yule. Its bot-played whole reign and its performance spec are skipped unless asked for, and were not run today. `tests/sim/` plays whole reigns in the simulation without the UI.
- **Store screenshots, the feature graphic and the 512 icon** are taken in headless Chromium from the dev server (not from a simulator or emulator): 1290×2796, 2064×2752, 1080×1920, 1440×2560 and 2160×3840, six each, every one looked at. No keyboard hint appears on any screen in them, and none is drawn anywhere in the game.

## Device QA checklist (needs real phones)
As of 2026-12-20 **nothing here has been checked on a real device.** E = seen in the Android emulator, S = seen in the iOS simulator, ☐ = not checked at all. "Built and run so far" above has the detail.

- ☐ No scroll/zoom/selection (`touch-action:none` on the canvas; `overscroll-behavior:none` and `user-select:none` on the body).
- ☐ Auto-pause on app switch; no catch-up burst on return.
- S/E Notch / Dynamic Island / camera cutout / home indicator: the canvas is clear of them (title screen on both; a reign's HUD on Android only).
- ☐ Audio unlocks on the first tap (iOS silent switch: Web Audio follows the ringer).
- E Save survives an app kill (Android; not checked on iOS).
- E Android Back: pauses, goes back, and leaves from the title.
- E Settings → PRIVACY POLICY opens the browser (Android; needs a hand tap on iOS).
- ☐ 10-minute battery/thermal session (`?debug` FPS after 10 min).
- ☐ PWA install and offline launch on iOS Safari and Android Chrome.
- ☐ iPad: rotates, letterboxes, tap targets still ≥ 44 pt (portrait letterbox seen in the simulator; rotation not).

## Performance

Budget: 60 fps on a 2021 mid-range Android phone. Measure with `?debug` (overlay) or `?perf` (`window.__perf()` only, see `docs/tech-stack.md` → "Dev hooks"). To add an automated check, port `../captain-blastroid/e2e/perf.spec.ts`: it launches the heaviest moments with `?t=…&god&perf&mute`, applies Chromium's CPU throttle (4× is DevTools' "mid-tier mobile") and asserts on `window.__perf().run`.

| Scenario | Entities | Sim avg / max | Render avg / max | FPS |
|---|---|---|---|---|
| *(fill in: the heaviest moments, on what hardware, at what throttle)* | | | | |

If frame time exceeds 16 ms on a device, in order: cap the particle budget, cache static HUD drawing to an offscreen canvas, and only then consider a WebGL `Renderer` behind `gfx/renderer.ts`.

## Store release

Publisher: 302 Comedy LLC (Apple team id in `.env.local`, never in a tracked file). Bundle id / application id: `com.comedy302.wyrdham`, permanent once a build is uploaded.

**Secrets stay out of the repo.** `.env.local` (gitignored) holds `ASC_KEY_ID`, `ASC_ISSUER_ID` and `APPLE_TEAM_ID` (stamping writes the team id there); the App Store Connect API key is `~/.appstoreconnect/private_keys/AuthKey_<id>.p8`; the Android upload keystore lives outside the repo and its passwords are in `android/local.properties` (gitignored) as `RELEASE_*`. On 2026-12-20 this Mac's `.env.local` held only `APPLE_TEAM_ID`: with no key id or issuer id, the `asc-*.mjs` scripts and the signed export in `ios.sh` could not be run.

**The Android upload key** was made on this Mac on 2026-12-20: `~/keystores/wyrdham-upload.jks` (JKS, RSA 2048, alias `upload`, valid 10,000 days to 2054-05-07, `CN=302 Comedy LLC, O=302 Comedy LLC, C=US`), mode 600. Its store and key passwords are one random value, held only in `android/local.properties` (mode 600, gitignored) beside `sdk.dir`. **Neither file exists anywhere else: copy both off this Mac before the first upload.** Enrol in Play App Signing (Google holds the app signing key) so that a lost upload key can be reset by Google. The certificate's fingerprints are public, and Play shows the same ones under App integrity → Upload key certificate:

- SHA-256 `B0:32:05:B9:19:E7:AC:85:E6:1C:C8:0D:16:8E:12:F0:F1:60:14:70:8B:13:AD:F6:9B:2C:8A:C8:DE:F2:A5:35`
- SHA-1 `EC:EE:67:CA:11:B3:52:D0:5C:83:8F:78:59:6E:DC:72:C7:B6:24:78`

**Builds**
- Android: `tools/release/android.sh` → `android/app/build/outputs/bundle/release/app-release.aab` (signed when `RELEASE_*` are set). Check it with `jarsigner -verify` and `keytool -printcert -jarfile` from the JDK. A debug APK for the emulator: `cd android && JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug`.
- iOS: `set -a; . ./.env.local; set +a; tools/release/ios.sh` archives, signs and uploads to TestFlight (`--no-upload` stops after the export). The app record has to exist in App Store Connect first. The archive step alone, unsigned: the `xcodebuild … CODE_SIGNING_ALLOWED=NO archive` line in that script.
- Bump `versionCode` (Android) and `CURRENT_PROJECT_VERSION` (iOS) for every upload; the marketing version comes from `package.json`.

**Listing**
- Copy, category, rating answers and review notes: `store/listing.md`. `node tools/release/asc-listing.mjs` pushes them to App Store Connect (safe to re-run; submits nothing).
- Screenshots: `npx vite --port 5141`, then `node tools/release/screenshots.mjs` writes `store/screenshots/{ios,ipad,android,android-tablet7,android-tablet10}` (gitignored; `SHOT_PLATFORM=ios` takes one set, `SHOT_ONLY=wyrm` one shot, `SHOT_URL=http://localhost:5151` uses a server on another port). Its `SHOTS` list is the store page's six moments: each is a URL using the "jump to moment" flags, played by the sim bot, then the item ids to tap. `node tools/release/asc-screenshot-set.mjs ios APP_IPHONE_67` (and `ipad APP_IPAD_PRO_3GEN_129`) uploads a set; `asc-screenshot.mjs <file>` replaces one.
- Play feature graphic (1024×500) and store icon (512×512): `node tools/release/feature-graphic.mjs`, with the same dev server up and after the screenshots → `store/screenshots/feature-graphic.png` and `play-icon-512.png`.
- Privacy policy: `public/privacy.html`, served at `privacy.html` on GitHub Pages and linked from Settings in the app (App Review requires the in-app link). It is also the listing's support URL: its Contact section has the address.

**Store-side steps (need the accounts)**
- `store/listing.md` → "The owner's click list" has the steps for both stores in order, and the rest of that file has every form's answers. Nothing has been uploaded to either store.
- App Store Connect: New App with the bundle id, App Privacy as in `store/listing.md` (entered on the web), age rating, the App Review contact (by hand: it is not in the repo), upload, TestFlight, submit. The review notes answer purpose, access, purchases and external services up front: it avoids a 2.1 information request.
- Play Console: create the app, the App content declarations, the store listing, Play App Signing, internal testing, production.

**Ad creative:** `tools/ads/` (see `docs/tech-stack.md` → "Tools"). `capture.mjs` films clips frame-exactly from the dev server, `edit.mjs` cuts them to the music bed's beat in 9:16, 1:1 and 16:9, `stills.mjs` makes image ads. Output goes to `store/ads/` (gitignored).

## In-app purchases

The scaffold carries only the generic plumbing: `Platform.store` (`src/platform/platform.ts`), the native implementation (`src/platform/capacitor/store.ts`) and the dev fake (`src/platform/web/devStore.ts`). A game that sells or gates content ports these from `../captain-blastroid`:

| What | Port from |
|---|---|
| Which content a pack holds | `../captain-blastroid/src/content/packs.ts` (+ `packs.test.ts`) |
| Ownership: cached, refreshed from the store, never part of the save | `../captain-blastroid/src/meta/entitlements.ts` (+ `entitlements.test.ts`, `entitlements.paid.test.ts`) |
| Boot order (save → entitlements → enforce ownership) | `../captain-blastroid/src/scenes/BootScene.ts` |
| The store screen (get, buy, restore) | `../captain-blastroid/src/scenes/ExpansionScene.ts` |
| Dev flags `?dlc=0` (locked web build) and `?dlc=store` (fake store) | `../captain-blastroid/src/debug/flags.ts` |
| Web build without the paid content (`VITE_WEB_DLC=locked` in the Pages workflow) | `../captain-blastroid/.github/workflows/pages.yml` |
| Anonymous once-per-install milestone counts (optional) | `../captain-blastroid/src/meta/telemetry.ts`, `../captain-blastroid/tools/telemetry/supabase.sql` |

For a paid product: create a non-consumable with its `productId` on both stores, sign the Paid Apps agreement, and test buy / cancel / restore / refund with sandbox accounts.

## Known issues / follow-ups
- **iOS PWA:** Safari has no Screen Orientation lock, so landscape shows the letterboxed game; no `navigator.vibrate`, so haptics need the native app.
- **A reign in progress is not saved.** The save holds progress and settings; it is written when a reign ends or a setting changes. If the system kills the app in the background mid-reign, that reign is gone (five to eight minutes of play). The game pauses on app switch, so this only happens when the phone reclaims the app.
- **`@types/node`** used by `tools/pwa/*.ts` and `vite.config.ts` is a transitive dev dependency (via `@capacitor/cli`). Add it explicitly if that ever changes.
- **The native `public/` folders** are gitignored build output. Always `npx cap sync` after `npm run build`.
