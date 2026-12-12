# SSS + Supabase setup (beginner guide)

This turns the local SSS app into a two-phone live feed. Do the steps in order.
You only need a free Supabase account and this Android project.

## 1. Create a Supabase project

Open https://supabase.com and sign in. Create a new project, choose a name and a
database password, and wait until the project finishes starting.

Explanation: Supabase gives you a hosted Postgres database, realtime channels and
a small file-storage bucket. The app uses all three.

## 2. Open the SQL editor

In the Supabase dashboard, open **SQL Editor** and create a new query.

Explanation: both SQL files are ordinary Postgres SQL. The first creates the
tables and policies; the second inserts sample posts.

## 3. Run the schema

Copy the whole of `supabase/schema.sql` into the editor and press **Run**.

Explanation: this creates `posts`, `post_likes`, `post_comments`, `post_views`
and `post_reposts`, turns on Row Level Security, adds the realtime publication,
and creates the public `sss-media` storage bucket. The last part of the file
also creates the storage policies.

## 4. Run the seed

Open a new query, copy the whole of `supabase/seed.sql`, and press **Run**.

Explanation: this inserts six sample posts so the first launch is not empty.
It is safe to run twice; existing rows are left alone.

## 5. Copy the project URL

Go to **Project Settings → API**. Copy **Project URL**.

Explanation: this is the address the app uses for the database and realtime
connection. It looks like `https://your-project.supabase.co`.

## 6. Copy the anon public key

On the same page, copy the **anon public** key.

Explanation: the anon key is designed to be shipped in a client app. It only
has the permissions allowed by the RLS policies. Never use the `service_role`
key in this app; it bypasses RLS and must stay secret.

## 7. Paste both values into config.js

Open `app/src/main/assets/www/config.js` and fill both strings:

```js
window.SSS_CONFIG = {
  SUPABASE_URL: "https://your-project.supabase.co",
  SUPABASE_ANON_KEY: "paste-the-anon-public-key-here"
};
```

Explanation: the app checks these two values at startup. If either is empty it
stays in Local mode and never calls Supabase.

## 8. Rebuild the APK

```bash
./gradlew assembleDebug --no-daemon
```

Explanation: the web assets are bundled into the APK, so the new config only
takes effect after a rebuild. The APK is at
`app/build/outputs/apk/debug/app-debug.apk`.

## 9. Install on both phones

Install the same APK on two devices. Open the app on both.

Explanation: each install gets its own `client_id` in localStorage. The app uses
that id for likes, views and ownership checks. No login is required.

## 10. Check that live mode is on

Look at the chip at the top of the app. It should say **Live · 2** when both
phones are open. Open a post on one phone and like it; the other phone updates
without a refresh.

Explanation: Realtime listens for changes on all five tables, and presence
counts the connected clients on the `sss-presence` channel.

## Numeric settings (later)

These are not required for the first demo. Change them only if you need to.

- Media upload limit in the app: 6 MB per photo or voice note.
- Photo compression: longest side 1000 px, JPEG quality 0.72.
- Voice note maximum recording length: 30 seconds.
- Feed fetch limit: latest 50 posts.
- Viewed-by threshold: 60% of the post visible for about 1 second.
- Realtime presence channel: `sss-presence`; feed channel: `sss-feed`.

## Prototype security note

The app has no accounts. The SQL policies allow anyone with the anon key to read
and insert, and allow update/delete when the request header `x-client-id`
matches the row's `client_id`. That is a prototype-level check, not real
authentication: a malicious client can send any `x-client-id`. Before using
this outside a class demo, add Supabase Auth, make `client_id` come from the
authenticated user, and tighten every policy.
