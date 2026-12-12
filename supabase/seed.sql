-- Sample feed for SSS. Safe to run more than once.
-- Replace the placeholder names/places with your campus if you like.
insert into public.posts (id, client_id, author_name, avatar_color, body, category, place, valid_until)
values
  ('11111111-1111-4111-8111-111111111111', 'seed-ayu', 'Ayu Prameswari', '#d00000',
   'The good iced tea is back at the 2nd floor canteen. If you were waiting for a sign, this is it.',
   'Food', 'Canteen · 2nd floor · 120 m', now() + interval '2 hours'),
  ('22222222-2222-4222-8222-222222222222', 'seed-rian', 'Rian Saputra', '#1f2937',
   'Quiet floor is actually quiet today. Third row by the window is free — bring your charger.',
   'Study', 'Library · 3rd floor · 300 m', now() + interval '4 hours'),
  ('33333333-3333-4333-8333-333333333333', 'seed-mira', 'Mira Larasati', '#b7791f',
   'Someone left a black umbrella in the lobby. It is on the bench near the lift — I gave it to security.',
   'Lost and found', 'Dorm B · lobby · 450 m', now() + interval '1 day'),
  ('44444444-4444-4444-8444-444444444444', 'seed-sss', 'SSS', '#d00000',
   'Somebody nearby knows something you need right now. Post what you know, tag where you are, and let the right person find it.',
   'Events', 'President University · right now', null),
  ('55555555-5555-4555-8555-555555555555', 'seed-bima', 'Bima Pratama', '#1f9d55',
   'The lab printer is working again. Bring your own paper; the tray is empty.',
   'Help', 'Lab 3 · Faculty of Computing', now() + interval '6 hours'),
  ('66666666-6666-4666-8666-666666666666', 'seed-sari', 'Sari Wijaya', '#6f42c1',
   'Free campus health check at the atrium until 3 pm. Blood pressure and BMI, no appointment.',
   'Events', 'Atrium · main building', now() + interval '5 hours')
on conflict (id) do nothing;
