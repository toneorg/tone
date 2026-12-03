-- O mínimo do Supabase que as migrations usam, para aplicá-las num Postgres puro (CI, DATABASE_URL
-- qualquer). Num banco Supabase tudo isto já existe e este arquivo não é aplicado.
-- Papéis e `auth.uid()` seguem os do Supabase (supabase/postgres, migrations de auth).

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key,
  email text,
  created_at timestamptz default now()
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

-- Último login (o painel mostra quem ainda não aceitou o convite).
alter table auth.users add column if not exists last_sign_in_at timestamptz;
