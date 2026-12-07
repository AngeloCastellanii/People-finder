-- Pegar en Supabase → SQL Editor → Run
-- Corrige permisos para que la app pueda usar las tablas

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;

alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Storage
grant usage on schema storage to authenticated, anon, service_role;
grant select on storage.buckets to authenticated, anon, service_role;
grant select, insert, update, delete on storage.objects to authenticated, service_role;

-- Realtime (si falla porque ya estaba, ignóralo)
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;
