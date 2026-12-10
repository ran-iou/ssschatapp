# SSS — Somebody, Somewhere, Something

A small location-aware social app built for Android.

## The idea

**Somebody, somewhere, at the right time knows something.**

SSS is a feed of things people know, tagged with where they are. A post about a free seat in the library, a restocked canteen, or a lost umbrella is useful to the person standing 120 metres away — not to a global timeline three days later.

## What is in the app

- **Home feed** with "For you" and "Nearby" tabs.
- **Hyperlocal posts** with place + distance + time on every post.
- **Create post** with text, photo from the gallery, a recorded voice note, and a location tag.
- **Photo posts** compressed and stored on the device.
- **Voice notes** recorded with the microphone, playable in the feed and in chats.
- **Likes, comments, reposts and bookmarks** saved locally.
- **Private messages** with text, photos and voice notes, plus simulated replies.
- **Explore** with trending nearby topics and people to follow.
- **Profile** with posts, follower stats and a profile header.
- **Persistent local data** via localStorage — posts and chats survive restarts.
- **Share sheet** — share any post through Android.
- **Home-screen shortcuts** — New post, Messages and Profile.
- **Loading bar, offline/error screen and retry**.
- **App splash screen** on Android 12+.
- **Edge-to-edge layout** with system-bar, cutout and keyboard insets.

## Android build

```bash
./gradlew assembleDebug --no-daemon
```

APK: `app/build/outputs/apk/debug/app-debug.apk`
Copy: `SssChat-debug.apk`

The project is a standard Android Studio project (Gradle Kotlin DSL, Java).

## Run it

Open `SssChatApp` in Android Studio and press Run, or install:

`SssChat-debug.apk`

The app is offline-first. No server is required.

## Notes

- The bundled `server/` folder is the old WebSocket experiment and is not used by this build.
- The app is a WebView shell around a bundled local web app, so it works without a network.
- Built with minSdk 24 / targetSdk 37.
- `preview.png` is a screenshot of the feed for review.
