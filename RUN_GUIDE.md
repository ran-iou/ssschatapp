# How to open, run and demo SSS

This is the practical guide: open the project, start an emulator, run the app,
use every screen, and push changes to git. If you only want to show the app,
install `SssChat-debug.apk` and skip to "Using the app".

Repository: https://github.com/ran-iou/ssschatapp (branch `main`)
Package: `com.example.ssschat`

## 1. What you need

- Android Studio (recent build that supports AGP 9.4.1 and Gradle 9.6; the
  bundled JDK 21 is fine).
- Android SDK Platform 37 and Build-Tools 37 (Android Studio offers to download
  them on first sync).
- An emulator or a phone with USB debugging.

No Supabase account is needed for the normal Local-mode demo.

## 2. Open the project in Android Studio

1. Get the project. Either clone it:
   ```
   git clone https://github.com/ran-iou/ssschatapp.git
   cd ssschatapp
   ```
   or download the ZIP from the Finale folder / GitHub and unzip it.
2. Android Studio > **File > Open** and select the **SssChatApp** folder (the one
   that contains `settings.gradle.kts`). Do not open a parent folder.
3. Wait for **Gradle Sync**. The first sync downloads Gradle, AGP and the SDK
   pieces; keep the internet on. If it asks to install SDK Platform 37, accept.
4. When sync finishes, the project tree shows `app` with a green run arrow.

If `local.properties` is missing, Android Studio creates it automatically with
` sdk.dir=<your SDK path>`. Never commit that file.

## 3. Start the emulator

1. **Tools > Device Manager** (or the phone icon in the toolbar).
2. Pick an existing device and press **▶**. If none exists: **Create Virtual
   Device > Pixel 7 > API 36 (or API 30) > Finish**, then start it.
3. Wait until the Android home screen appears on the emulator window.
4. If the emulator is not visible, open the **Running Devices** tool window: the
   emulator is there and can be enlarged for a projector.

The app was tested on an **API 30 AOSP** image (720x1280). Pixel images with
Google Play work too.

## 4. Run the app

1. At the top of Android Studio, the run configuration should read **app**.
2. Select your running emulator in the device dropdown.
3. Press **Run ▶** (Shift+F10). Gradle builds, installs and opens the app.
4. Next times you can also open it from the emulator's app drawer: the icon is
   **SSS**.

First launch asks for **camera** and **microphone** permission. Allow both;
photos, voice notes and dictation need them.

To build the APK without running it:

```bash
./gradlew assembleDebug --no-daemon
# app/build/outputs/apk/debug/app-debug.apk
```

## 5. Using the app

- **Feed.** Opens on *For you*. *Nearby* narrows the list to posts that carry a
  place. The chips (All, Study, Food, Help, Lost & found, Events, Campus) filter
  by category, and **Show expired** reveals posts whose useful-for window passed.
- **Map.** Tap **Map** next to "President University · right now". A sheet opens
  with OpenStreetMap tiles, one pin per tagged post (tap a pin for the post) and
  a list underneath that jumps to the post. Tiles need internet; the pins and
  the list work offline.
- **Viewed by.** Leave a post on screen for one second and the line under it
  changes to "Viewed by 1". Tap it to see who viewed it. Your own posts never
  count your own view.
- **Compose.** The red **+** opens the composer: text, photo, voice note,
  location, category and useful-for (30 min, 2 h, today, no limit). **Dictate**
  uses Android speech recognition (needs Google speech + internet; the emulator
  without Play services shows a toast instead).
- **Post actions.** Comment, repost, like, share (Android share sheet) and
  bookmark. On your own posts, **Edit** and **Delete**; Delete asks in a sheet
  first.
- **Messages.** Text conversations. They stay on the device, like bookmarks.
- **Explore.** Trend and people search.
- **Profile.** Your posts and counts; the display name comes from Settings.
- **Settings.** Light / Dark / System themes, six accent colours, display name.
  Theme and accent survive a restart.

Sample content: three of the four sample posts carry a bundled photo
(`assets/www/media/`) and one carries a voice note, so the feed demonstrates
photo and voice uploads without you recording anything first.

## 6. Git

The repository is public: https://github.com/ran-iou/ssschatapp

Clone:

```bash
git clone https://github.com/ran-iou/ssschatapp.git
cd ssschatapp
```

Normal change cycle:

```bash
git status                     # see what changed
git add -A
git commit -m "feat(mad): what you changed"
git push origin main           # needs your GitHub login
```

The APK, `build/`, `.gradle/`, `.idea/` and `local.properties` are ignored on
purpose; do not add them.

## 7. If the lecturer clones the repo

Yes, he can run it, with two conditions:

1. A recent Android Studio that understands **AGP 9.4.1 / Gradle 9.6**
   (a 2026-era Studio; older 2024 builds refuse the project).
2. Internet for the first Gradle sync, and **SDK Platform 37** installed
   (Studio offers it). `minSdk` is 24, so any emulator from API 24 up works.

Steps for him: clone > Open > wait for sync > start an emulator > Run ▶.

If his Studio is older, he does not need to build at all: install the APK from
the GitHub **Releases** page (or `SssChat-debug.apk` in the submission folder):

```bash
adb install -r SssChat-debug.apk
adb shell am start -n com.example.ssschat/.MainActivity
```

The released APK is a debug build: fine for a demo and for sideloading, not for
Play Store distribution.

## 8. Live mode (optional)

Local mode is the default. To share one feed between two phones: create a
Supabase project, run `supabase/schema.sql` then `supabase/seed.sql`, paste the
Project URL and anon key into `app/src/main/assets/www/config.js`, rebuild and
install on both devices. The chip changes from `Local` to `Live · N`.

## 9. Troubleshooting

- **Blank screen**: the WebView failed to load assets. Check `adb logcat | grep
  CONSOLE`; the asset path or MIME mapping is the usual cause.
- **"Live mode needs a newer Android System WebView"**: the Supabase client was
  loaded but the WebView is too old (Chromium 83). Use Local mode or update
  Android System WebView.
- **No tiles on the map**: the emulator has no internet. Pins and the list still
  work.
- **Dictation toast**: no Google speech service on that image. Use a phone with
  Google app installed.
- **Delete does nothing**: it now opens a confirm sheet; a leftover build from
  before 14 December used `window.confirm`, which the WebView cannot show.
