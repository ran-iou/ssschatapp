# UNTESTED — read this before opening the app

Nothing in this build was launched. The only checks performed were:

- `node --check` on every JavaScript file.
- `./gradlew assembleDebug --no-daemon` (compile only, no install).
- No emulator, no adb, no browser preview, no screenshots.

Everything below is therefore **untested at runtime**. Check them in this order.

## First launch

1. The app opens without a white screen or a WebView error.
2. The top bar shows the SSS mark and the chip says `Local`.
3. The feed shows the sample posts, with category and useful-for badges.
4. The bottom navigation shows Home, Explore, Compose, Messages, Profile.
5. Settings gear opens the sheet; Light / Dark / System changes the whole UI
   before the next launch, and the status-bar icons stay readable.
6. Six accent swatches change the accent colour.
7. Display name changes and appears on a new post and on the profile.

## Feed

8. For you / Nearby tabs switch correctly.
9. Category chips filter; "Show expired" shows faded expired posts.
10. A post's "Viewed by N" increments once after about one second on screen.
11. Tapping "Viewed by" opens the list; the author's own view is not counted.
12. Pull-down does not break the page (pull-to-refresh is not implemented).

## Compose

13. Text post appears at the top and survives an app restart.
14. Photo picker, compression and display.
15. Voice note records, stops at 30 seconds, plays back in the feed.
16. Location button toggles the place line.
17. Category and useful-for selections are saved on the post.
18. "Useful for 30m" produces a countdown badge and disappears from the feed
    after it expires; "Show expired" brings it back.
19. Edit changes the text; Delete removes the post after confirmation.
20. Dictate in the composer: permission prompt, partial text, final text,
    EN / ID toggle, stop button, and no conflict with voice recording.
21. Dictate in a comment and in a direct message.

## Live mode (only after pasting Supabase keys and rebuilding)

22. The chip becomes `Live · N`; N increases when a second phone opens the app.
23. Post on phone A; it appears on phone B without refreshing.
24. Like on B; the counter changes on A.
25. Comment on B; it appears on A.
26. View a post on B; "Viewed by" changes on A.
27. Photo and voice upload to `sss-media`; the post shows the public URL.
28. Turn off the network, like a post, and confirm the toast; turn it back on and
    confirm the app recovers. The offline queue retries posts, not likes.
29. Open Settings on both phones to confirm theme is per-device (localStorage).

## Android shell

30. Share a post through the Android share sheet.
31. Home-screen shortcuts: New post, Messages, Profile.
32. Splash screen on Android 12+.
33. Status bar / cutout / navigation bar insets on a real phone.
34. Keyboard opens and the composer stays above it.
35. Back button from chat returns to Messages, then exits.

## Known risks

- The app was not run, so a JavaScript runtime error is possible even though
  syntax checks pass. If the screen is blank, connect Chrome DevTools to the
  WebView and read the console.
- Supabase SQL was not executed against a live project. Run `schema.sql` and
  fix any policy syntax error reported by the SQL editor before testing live
  mode.
- Speech recognition needs Google speech services and an internet connection on
  most phones. It will show a toast when unavailable.
- The `x-client-id` policy is prototype-only. It is not real authentication.
