-- Preferencias de género · pegar en SQL Editor → Run

alter table public.profiles
  add column if not exists gender text not null default 'other'
    check (gender in ('female', 'male', 'other'));

alter table public.profiles
  add column if not exists looking_for text not null default 'both'
    check (looking_for in ('female', 'male', 'both'));

-- Actualiza el trigger de registro para guardar género y preferencia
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
    case
      when raw_gender in ('female', 'male', 'other') then raw_gender
      else 'other'
    end,
    case
      when raw_looking in ('female', 'male', 'both') then raw_looking
      else 'both'
    end
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
