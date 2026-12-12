-- SSS prototype schema (Supabase / PostgreSQL)
-- Run this whole file once in Supabase → SQL Editor.
-- Prototype security: there are no accounts. The anon key is public.
-- The app sends x-client-id; update/delete policies compare it to client_id.
-- Anyone can still insert with any client_id, so this is NOT production security.
-- Documented limitation: use Supabase Auth and per-user RLS before real use.

create extension if not exists pgcrypto;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  author_name text,
  avatar_color text,
  body text,
  category text,
  place text,
  lat double precision,
  lng double precision,
  valid_until timestamptz,
  image_url text,
  audio_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, client_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id text not null,
  author_name text,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id text not null,
  author_name text,
  viewed_at timestamptz not null default now(),
  primary key (post_id, client_id)
);

create table if not exists public.post_reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  client_id text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, client_id)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists post_comments_post_id_idx on public.post_comments (post_id, created_at);
create index if not exists post_views_post_id_idx on public.post_views (post_id, viewed_at desc);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_views enable row level security;
alter table public.post_reposts enable row level security;

-- Public read/insert for the prototype.
drop policy if exists "sss posts read" on public.posts;
create policy "sss posts read" on public.posts for select using (true);
drop policy if exists "sss posts insert" on public.posts;
create policy "sss posts insert" on public.posts for insert with check (true);
drop policy if exists "sss posts update own" on public.posts;
create policy "sss posts update own" on public.posts for update
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id')
  with check (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');
drop policy if exists "sss posts delete own" on public.posts;
create policy "sss posts delete own" on public.posts for delete
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');

drop policy if exists "sss likes read" on public.post_likes;
create policy "sss likes read" on public.post_likes for select using (true);
drop policy if exists "sss likes insert" on public.post_likes;
create policy "sss likes insert" on public.post_likes for insert with check (true);
drop policy if exists "sss likes delete own" on public.post_likes;
create policy "sss likes delete own" on public.post_likes for delete
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');

drop policy if exists "sss comments read" on public.post_comments;
create policy "sss comments read" on public.post_comments for select using (true);
drop policy if exists "sss comments insert" on public.post_comments;
create policy "sss comments insert" on public.post_comments for insert with check (true);
drop policy if exists "sss comments update own" on public.post_comments;
create policy "sss comments update own" on public.post_comments for update
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');
drop policy if exists "sss comments delete own" on public.post_comments;
create policy "sss comments delete own" on public.post_comments for delete
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');

drop policy if exists "sss views read" on public.post_views;
create policy "sss views read" on public.post_views for select using (true);
drop policy if exists "sss views insert" on public.post_views;
create policy "sss views insert" on public.post_views for insert with check (true);
drop policy if exists "sss views delete own" on public.post_views;
create policy "sss views delete own" on public.post_views for delete
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');

drop policy if exists "sss reposts read" on public.post_reposts;
create policy "sss reposts read" on public.post_reposts for select using (true);
drop policy if exists "sss reposts insert" on public.post_reposts;
create policy "sss reposts insert" on public.post_reposts for insert with check (true);
drop policy if exists "sss reposts delete own" on public.post_reposts;
create policy "sss reposts delete own" on public.post_reposts for delete
  using (client_id = coalesce(current_setting('request.headers', true), '{}')::json->>'x-client-id');

-- Realtime for all five tables. Skip tables already in the publication.
do $$
declare t text;
begin
  foreach t in array array['posts','post_likes','post_comments','post_views','post_reposts'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Public media bucket. Public read, anon insert; no delete from the app.
insert into storage.buckets (id, name, public)
values ('sss-media', 'sss-media', true)
on conflict (id) do update set public = true;

drop policy if exists "sss media read" on storage.objects;
create policy "sss media read" on storage.objects for select
  using (bucket_id = 'sss-media');
drop policy if exists "sss media insert" on storage.objects;
create policy "sss media insert" on storage.objects for insert
  with check (bucket_id = 'sss-media');
