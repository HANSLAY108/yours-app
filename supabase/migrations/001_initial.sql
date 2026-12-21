-- ============================================================================
-- Yours: Private Two-Person Chat — Initial Supabase Migration
-- Paste this entire file into the Supabase SQL Editor and run it once.
-- ============================================================================

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  last_seen timestamptz default now(),
  theme text not null default 'auto' check (theme in ('light', 'dark', 'auto')),
  wallpaper text not null default 'blush' check (wallpaper in ('blush', 'cream', 'lavender', 'plum'))
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('text', 'voice', 'sticker')),
  content text,
  media_url text,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_messages_created_at_desc
  on public.messages (created_at desc);

create table if not exists public.sticker_packs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cover_url text
);

create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.sticker_packs(id) on delete cascade,
  image_url text not null,
  label text
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subscription jsonb not null,
  endpoint text generated always as (subscription->>'endpoint') stored,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- 3. Helper function: only users with a profile (max 2 accounts) are allowed
create or replace function public.is_couple_member()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid()
  );
$$;

-- 4. Trigger: auto-create profile on auth user creation (enforces max 2 users)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  member_count integer;
  fallback_name text;
begin
  select count(*) into member_count from public.profiles;
  if member_count >= 2 then
    raise exception 'This private space already has 2 accounts.';
  end if;

  fallback_name := coalesce(
    new.raw_user_meta_data->>'display_name',
    initcap(split_part(coalesce(new.email, 'Partner'), '@', 1))
  );

  insert into public.profiles (id, display_name)
  values (new.id, fallback_name);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. Row Level Security (RLS) on every table
alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.sticker_packs enable row level security;
alter table public.stickers enable row level security;
alter table public.push_subscriptions enable row level security;

-- profiles policies
create policy "Couple members can view profiles"
  on public.profiles for select
  using (public.is_couple_member());

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- messages policies
create policy "Couple members can read messages"
  on public.messages for select
  using (public.is_couple_member());

create policy "Couple members can send messages as themselves"
  on public.messages for insert
  with check (public.is_couple_member() and sender_id = auth.uid());

create policy "Recipient can mark messages as read"
  on public.messages for update
  using (public.is_couple_member() and sender_id <> auth.uid())
  with check (public.is_couple_member() and sender_id <> auth.uid());

-- sticker_packs & stickers policies
create policy "Couple members can view sticker packs"
  on public.sticker_packs for select
  using (public.is_couple_member());

create policy "Couple members can view stickers"
  on public.stickers for select
  using (public.is_couple_member());

-- push_subscriptions policies
create policy "Users manage own push subscriptions"
  on public.push_subscriptions for all
  using (public.is_couple_member() and user_id = auth.uid())
  with check (public.is_couple_member() and user_id = auth.uid());

-- 6. Realtime Publication
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;

-- 7. Storage Buckets
insert into storage.buckets (id, name, public)
values
  ('voice', 'voice', false),
  ('stickers', 'stickers', true),
  ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Storage RLS Policies
create policy "Couple members can read voice notes"
  on storage.objects for select
  using (bucket_id = 'voice' and public.is_couple_member());

create policy "Couple members can upload voice notes"
  on storage.objects for insert
  with check (bucket_id = 'voice' and public.is_couple_member());

create policy "Couple members can delete own voice notes"
  on storage.objects for delete
  using (bucket_id = 'voice' and public.is_couple_member() and owner = auth.uid());

create policy "Public read access for stickers"
  on storage.objects for select
  using (bucket_id = 'stickers');

create policy "Couple members can upload stickers"
  on storage.objects for insert
  with check (bucket_id = 'stickers' and public.is_couple_member());

create policy "Public read access for avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Couple members can upload avatars"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and public.is_couple_member());

create policy "Couple members can update avatars"
  on storage.objects for update
  using (bucket_id = 'avatars' and public.is_couple_member());

-- 8. Starter Sticker Pack ("Sunday Love Pack")
do $$
declare
  pack_uuid uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into public.sticker_packs (id, name, cover_url)
  values (pack_uuid, 'Sunday Love Pack', '/stickers/warm-hug.svg')
  on conflict (id) do nothing;

  insert into public.stickers (pack_id, image_url, label)
  select pack_uuid, v.image_url, v.label
  from (values
    ('/stickers/warm-hug.svg', 'Warm hug'),
    ('/stickers/love-note.svg', 'Love note'),
    ('/stickers/goodnight.svg', 'Goodnight'),
    ('/stickers/for-you.svg', 'For you'),
    ('/stickers/miss-you.svg', 'Miss you'),
    ('/stickers/coffee-date.svg', 'Coffee date')
  ) as v(image_url, label)
  where not exists (
    select 1 from public.stickers s where s.pack_id = pack_uuid and s.image_url = v.image_url
  );
end $$;
