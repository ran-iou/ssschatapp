# Notes for the owner

## What was built

- Design-token CSS with light, dark and system themes, six accent colours, and
  a settings sheet.
- Local/live data layer: `www/sync.js`, `www/config.js`, `supabase/schema.sql`,
  `supabase/seed.sql`, and a locally vendored Supabase UMD build.
- Supabase tables for posts, likes, comments, views and reposts, realtime and
  presence, plus a public `sss-media` bucket.
- Viewed-by tracking with IntersectionObserver and a viewer list.
- Native SpeechRecognizer bridge with EN/ID dictation in composer, comments and
  messages.
- Right-time expiry, category filters, search, edit/delete, notifications and
  away-from-top "New posts" pill.

## Decisions and fallbacks

- **No runtime test was performed**, as instructed. The APK compiles only.
- **Theme is per device.** It is stored in localStorage, not in the shared
  Supabase profile.
- **Bookmarks and DMs stay local** in both modes. This was an explicit design
  choice in the brief.
- **No accounts.** The anon key identifies the app, not a person. `client_id`
  is a random UUID stored on the device.
- **Prototype RLS.** Update/delete policies compare `x-client-id` to the row's
  `client_id`. A malicious client can spoof this header. This is documented in
  `SUPABASE_SETUP.md`; it is not production security.
- **Offline queue** only queues new posts. Likes/comments/views made offline show
  a toast and are not replayed; the UI remains optimistic until the next fetch.
- **Media fallback** keeps a base64 data URL inside the post if a Storage upload
  fails. Large media can hit localStorage limits; the app shows a storage toast
  rather than crashing.
- **Supabase client** was copied from the existing Let Me Cook vendor bundle.
  It is a UMD build exposing `window.supabase.createClient`.
- **No SQL execution test.** The SQL was written for Supabase Postgres but was
  not run against a live project.
- **No image/icon for dictation** was added as a separate drawable; the buttons
  use inline SVG, which keeps the APK small.
- **Pull-to-refresh** is not implemented; realtime push makes it unnecessary for
  the demo. The prompt allowed this to be cut last.

## Before the presentation

1. Read `TESTED.md` — what passed on the emulator and what still needs a phone.
2. For Live mode, create the Supabase project and run `supabase/schema.sql` then `seed.sql`.
3. Paste the URL and anon key into
   `app/src/main/assets/www/config.js`.
4. Rebuild:
   `./gradlew assembleDebug --no-daemon`
5. Install on two phones and check the `Live · 2` chip.
6. Update `preview.png` with a real screenshot once the app runs.

## Push commands (run these yourself)

The repository has no remote. Create an empty GitHub repository, then run:

```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

Do not commit `local.properties`, `build/`, `.gradle/` or any real Supabase
service key. The anon key is public by design but is still kept out of this
repository; it goes into the bundled `config.js` locally.
