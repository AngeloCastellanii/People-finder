-- Círculo · esquema Supabase
-- 1) Crea un proyecto nuevo en https://supabase.com
-- 2) SQL Editor → pega este archivo → Run
-- 3) Authentication → Providers → Email → desactiva "Confirm email"
-- 4) Copia URL y anon key a .env y vuelve a compilar

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  email text not null,
  bio text not null default '' check (char_length(bio) <= 280),
  avatar_url text,
  gender text not null default 'other' check (gender in ('female', 'male', 'other')),
  looking_for text not null default 'both' check (looking_for in ('female', 'male', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists gender text not null default 'other';
alter table public.profiles add column if not exists looking_for text not null default 'both';

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'rejected', 'passed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create index if not exists friendships_addressee_status_idx
  on public.friendships (addressee_id, status);

create index if not exists friendships_requester_status_idx
  on public.friendships (requester_id, status);

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  friendship_id uuid not null unique references public.friendships (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  image_url text,
  created_at timestamptz not null default now(),
  check (char_length(btrim(body)) > 0 or image_url is not null)
);

create index if not exists messages_chat_created_idx
  on public.messages (chat_id, created_at);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_gender text := lower(btrim(coalesce(new.raw_user_meta_data->>'gender', 'other')));
  raw_looking text := lower(btrim(coalesce(new.raw_user_meta_data->>'looking_for', 'both')));
begin
  insert into public.profiles (id, name, email, bio, avatar_url, gender, looking_for)
  values (
    new.id,
    case
      when char_length(btrim(coalesce(new.raw_user_meta_data->>'name', ''))) between 2 and 60
        then btrim(new.raw_user_meta_data->>'name')
      when char_length(split_part(coalesce(new.email, ''), '@', 1)) between 2 and 60
        then split_part(new.email, '@', 1)
      else 'Usuario'
    end,
    new.email,
    coalesce(btrim(new.raw_user_meta_data->>'bio'), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data->>'avatar_url', '')), ''),
    case when raw_gender in ('female', 'male', 'other') then raw_gender else 'other' end,
    case when raw_looking in ('female', 'male', 'both') then raw_looking else 'both' end
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a)
      )
  );
$$;

create or replace function public.is_chat_member(target_chat uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.chats c
    join public.friendships f on f.id = c.friendship_id
    where c.id = target_chat
      and f.status = 'accepted'
      and (f.requester_id = uid or f.addressee_id = uid)
  );
$$;

create or replace function public.ensure_chat_for_friendship()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'accepted' then
    insert into public.chats (friendship_id)
    values (new.id)
    on conflict (friendship_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists friendships_ensure_chat on public.friendships;
create trigger friendships_ensure_chat
  after insert or update of status on public.friendships
  for each row execute function public.ensure_chat_for_friendship();

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'No autenticado';
  end if;
  delete from storage.objects
  where bucket_id in ('avatars', 'chat-images')
    and (storage.foldername(name))[1] = uid::text;
  delete from auth.users where id = uid;
end;
$$;

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships
  for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

drop policy if exists friendships_insert on public.friendships;
create policy friendships_insert on public.friendships
  for insert to authenticated
  with check (requester_id = auth.uid());

drop policy if exists friendships_update on public.friendships;
create policy friendships_update on public.friendships
  for update to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid())
  with check (requester_id = auth.uid() or addressee_id = auth.uid());

drop policy if exists chats_select on public.chats;
create policy chats_select on public.chats
  for select to authenticated
  using (public.is_chat_member(id, auth.uid()));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages
  for select to authenticated
  using (public.is_chat_member(chat_id, auth.uid()));

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_chat_member(chat_id, auth.uid())
  );

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects
  for select to public
  using (bucket_id = 'avatars');

drop policy if exists avatars_write on storage.objects;
create policy avatars_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists chat_images_read on storage.objects;
create policy chat_images_read on storage.objects
  for select to public
  using (bucket_id = 'chat-images');

drop policy if exists chat_images_write on storage.objects;
create policy chat_images_write on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists chat_images_delete on storage.objects;
create policy chat_images_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'chat-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
