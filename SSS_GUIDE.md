# SSS — Somebody, Somewhere, Something

A location-aware social app for Android. The point: **somebody nearby knows
something you need, right now.**

## What is in this version

### Local mode and live mode
- **Local mode** is the default. Posts, likes, comments, views, bookmarks and
  messages live in localStorage on one device.
- **Live mode** is enabled when `www/config.js` has a Supabase URL and anon key.
  The feed, likes, comments, views and media then come from Supabase, and two
  phones see the same data in real time. The top-bar chip shows `Local` or
  `Live · N`, where N is the number of clients online through Realtime presence.
- Bookmarks and private messages remain local in both modes.

### Feed and posting
- For you / Nearby tabs.
- Category chips: Study, Food, Help, Lost and found, Events, Campus.
- Nearby map sheet: OpenStreetMap tiles, one pin per tagged post, and a list that
  jumps to the post. Tiles need internet; pins and the list do not.
- Sample content ships with three bundled photos and one bundled voice note, so
  photo and voice posts can be demonstrated without recording anything.
- Right-time posts: useful for 30 minutes, 2 hours, today, or no limit.
  A countdown appears on the post; expired posts fade and are hidden unless
  "Show expired" is on.
- Compose: text, photo, voice note, location tag, category and useful-for.
- Photo compression before upload.
- Search inside Explore; hashtags and mentions are highlighted in post text.
- Edit and delete your own posts.
- A "New posts" pill appears when a realtime update arrives while scrolled down.

### Social actions
- Likes, comments, reposts and bookmarks.
- "Viewed by N" under each post. A view counts after 60% of the post has been
  visible for about one second. Tap the line to see who viewed it.
- Notifications badge for likes, comments and views (local record).

### Media
- Photos are compressed to JPEG.
- Voice notes are recorded with MediaRecorder.
- In Live mode, both are uploaded to the public `sss-media` bucket and the post
  stores the public URL. If upload fails, the app keeps the data URL in the post
  and shows a toast; this is the "convert to string" fallback.

### Speech to text
- Dictate button in the composer, comment field and message input.
- Native Android SpeechRecognizer with partial results.
- EN / ID language toggle; the default follows the last choice.
- Dictation and voice recording are mutually exclusive.
- Errors (no service, no internet, permission denied, no match) show a toast.

### Appearance
- Light, Dark and System themes.
- Six accent colours: Signal red, Teal, Indigo, Amber, Forest, Graphite.
- Theme is applied before the first paint; Android status/navigation icon
  colours follow through `SssNative.setBarStyle(dark)`.
- Settings sheet also edits the display name.

### Existing features kept
- Private messages with text, photos and voice notes.
- Explore trends and people.
- Profile posts and stats.
- Android share sheet.
- Home-screen shortcuts: New post, Messages, Profile.
- Splash screen, loading bar, offline/error screen, edge-to-edge insets.

## Android build

```bash
./gradlew assembleDebug --no-daemon
```

APK: `app/build/outputs/apk/debug/app-debug.apk`
Copy: `SssChat-debug.apk`

The project is a standard Android Studio project (Gradle Kotlin DSL, Java),
package `com.example.ssschat`, minSdk 24, targetSdk 37.

## Run it

Install `SssChat-debug.apk` or open the project in Android Studio and press Run.
The build has been run on an Android 11 emulator; see `TESTED.md` for exactly
what passed and what is still unverified.

## Supabase

See `SUPABASE_SETUP.md`. The short version:

1. Create a free Supabase project.
2. Run `supabase/schema.sql` and then `supabase/seed.sql` in the SQL editor.
3. Paste the Project URL and anon public key into `www/config.js`.
4. Rebuild the APK.

## Demo script for the presentation

### Without Supabase (Local mode, works today)

The chip says `Local`. Everything below runs on one phone and needs no network.

1. Open the app; the feed shows the sample posts with category and useful-for
   badges. Point at the `Local` chip.
2. Tap the `Map` pill next to the location; pins show where each post is.
3. Tap `Study`; only the study post remains. Tap `All`.
4. Open Compose; type a post, choose `Food` and `Useful 30m`, keep the location
   tag, and post it. The post appears at the top with both badges.
5. Wait a second on another post: `Viewed by` goes to 1. Tap the line to show
   the viewer list.
6. Like a post and add a comment. Open Messages and send a message.
7. Open Settings; switch to Dark, then choose the Teal accent. Close and reopen
   the app to show the choice survived.
8. Open Compose and tap Dictate: on a phone with Google speech it types as you
   speak; on an emulator without it, the toast explains why.
9. Delete your test post; the app asks first, then removes it.
10. Explain the Live mode path: paste the two Supabase values in `config.js`,
    rebuild, and two phones share the same feed (`Live · 2`).

### With Supabase (Live mode, after the keys are added)

Use one phone (A) and one phone/emulator (B) on the same Supabase project.

1. On A, open the app; the chip should say `Live · 2` when B is open.
2. On A, compose a post in `Study`, useful for 2 hours, and post it.
3. On B, the post appears without pulling to refresh; like it.
4. On A, the like counter changes; open the notification badge.
5. On B, open the post's "Viewed by" line after a second on screen.
6. On A, open Settings, switch Dark, then change the accent to Teal.
7. Dictate a short Indonesian sentence in the composer with the language set
   to ID; switch back to EN and dictate an English one.
8. On A, edit the post; on B, the text changes through Realtime.
9. On B, bookmark a post; explain that bookmarks and DMs stay device-local.
10. Turn off Wi-Fi on A briefly, like a post; the toast says it could not reach
    the server, and the app keeps working in its local queue.

## Notes

- `server/` is the old WebSocket experiment; it is legacy and unused.
- The app is a WebView shell around bundled assets served from
  `https://appassets.androidplatform.net`.
- Supabase prototype policies are not production security; there are no
  accounts. See `SUPABASE_SETUP.md` and `NOTES_FOR_OWNER.md`.
- Preview: `preview.png`.
