# SSS — Somebody, Somewhere, Something

A hyperlocal social app for Android. People post what they know, tagged with
where they are and how long the information stays useful, so somebody nearby
finds it at the right time.

- Package: `com.example.ssschat` (WebView shell around a bundled web app)
- Local mode by default; Supabase live mode when `www/config.js` holds keys
- Map, photo and voice posts, viewed-by, comments, messages, themes,
  speech-to-text

## Open and run it

Step-by-step (Android Studio, emulator, git, lecturer setup):
**[RUN_GUIDE.md](RUN_GUIDE.md)**

Quick version:

```bash
git clone https://github.com/ran-iou/ssschatapp.git
cd ssschatapp
./gradlew assembleDebug --no-daemon
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Or open the folder in Android Studio and press Run.

## Docs

- `RUN_GUIDE.md` — how to open, run, demo and push
- `SSS_GUIDE.md` — features and the presentation script
- `TESTED.md` — what was verified on an Android 11 emulator, and what was not
- `SUPABASE_SETUP.md` — live-mode setup
- `NOTES_FOR_OWNER.md` — decisions and fallbacks

The APK is published under **Releases** for anyone who does not want to build.
