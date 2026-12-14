# Tested — runtime pass on an Android 11 emulator

Date: 14 December 2026
Device: Android 11 (API 30), AOSP 720 x 1280, Android System WebView 83.0.4103.120
Build: `app-debug.apk` installed with `adb install -r`, launched with `adb shell am start`.

Everything below was executed on the device through the WebView debugging socket
(`adb forward` + Chrome DevTools Protocol). No item here is an assumption.

## Passed

1. App opens straight to the feed; no white screen, no JavaScript console errors.
2. Top bar shows the SSS mark and the `Local` chip.
3. Feed shows the sample posts with category and useful-for badges.
4. For you / Nearby switch correctly.
5. Category chips filter the list; Show expired toggles expired posts.
6. Viewed by increments once after about a second on screen, and the viewer list
   opens. Your own post does not count your own view.
7. Compose: text post appears at the top, keeps its category and useful-for
   badges, and survives a force-stop and relaunch.
8. Edit rewrites the post text in place.
9. Delete asks in an app sheet, then removes the post; Cancel keeps it.
10. Comments post and appear under the post.
11. Messages: the three sample conversations open; a sent message appears with
    a timestamp.
12. Explore search filters the trend list; Profile shows the post count and your
    own posts.
13. Settings: Light, Dark and System repaint the whole UI, including the bottom
    bar and the system bars; the choice survives a restart.
14. All six accent colours apply immediately.
15. Display name change persists and appears on new posts.
16. Share opens the Android share sheet with the post text.
17. Voice note: recording starts, timer runs, stopping produces a webm/opus clip
    in the composer.
18. Photo button opens the Android file picker.
19. Back from a chat returns to Messages; the next Back leaves the app.
20. Dictation reports "Speech recognition is not available on this device" on
    this image (no Google speech service) instead of failing.
21. Nearby map opens from the "Map" pill, renders OpenStreetMap tiles, shows one
    pin per tagged post and lists them; tapping a row jumps to the post.
22. A fresh install (pm clear) rebuilds the sample content: four posts, three
    photos and one voice note, all readable from bundled assets.

## Fixed because of this pass

1. Delete froze the WebView: `window.confirm` never returns in a plain WebView.
   Replaced with an in-app confirm sheet (`#confirmModal`).
2. Sample posts stored by an older build had no category, so the chips returned
   nothing. They are repaired from the seed on launch.
3. Viewed by stayed at 0 until the next re-render; the label now updates in place.
4. The bundled Supabase client threw `Uncaught SyntaxError: Unexpected token '='`
   in Chromium 83. It now loads only when `config.js` holds keys, so Local mode
   starts clean and fast.
5. Dark theme left a white bottom bar and a light page background. Both follow
   the theme now, and `SssNative.setBarStyle` tints the system bars too.
6. Header icons and post actions were under the 48 dp target; hit areas were
   enlarged.

## Not verified yet

- Supabase live mode: no project keys in `www/config.js`, so presence,
  the shared feed, cross-device likes/comments and Storage upload are untested.
- Keyboard insets on a real phone (the emulator used a hardware keyboard).
- Android 12+ splash screen and long-press home-screen shortcuts (test image is
  API 30).

## How to repeat the pass

```bash
adb install -r SssChat-debug.apk
adb shell am start -n com.example.ssschat/.MainActivity
adb shell cat /proc/net/unix | grep webview_devtools_remote   # find the pid
adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>
# open chrome://inspect or drive the page over CDP on port 9222
```

Screenshots from this pass are in `report_assets/screens/`.
