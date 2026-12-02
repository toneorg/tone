-- Loja, instalação Shopify, Lojistas e Admins tone.

create table public.lojas (
  id uuid primary key default gen_random_uuid(),
  -- Aparece na URL do loader (`/l/{slug}.js`).
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  nome text not null check (length(trim(nome)) > 0),
  -- Domínios aceitos no CORS do runtime público (RNF-10).
  dominios text[] not null default '{}',
  plataforma text not null check (plataforma in ('shopify', 'vtex', 'woocommerce', 'outra')),
  -- Fração de Visitantes no Grupo de controle (ADR 0006). Só o Admin tone muda.
  controle_pct smallint not null default 15 check (controle_pct between 0 and 50),
  -- Faixa contratada; os valores ainda estão em aberto (docs/decisoes.md). Teto nulo = sem teto (Piloto).
  faixa text not null default 'piloto',
  faixa_teto integer check (faixa_teto > 0),
  aparencia jsonb not null default '{}' check (jsonb_typeof(aparencia) = 'object'),
  seletores jsonb not null default '{}' check (jsonb_typeof(seletores) = 'object'),
  status text not null default 'onboarding' check (status in ('onboarding', 'ativa', 'pausada', 'encerrada')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create trigger lojas_atualizado_em before update on public.lojas
  for each row execute function private.tocar_atualizado_em();

-- Instalação do app Shopify. O token é cifrado pela API (AES-GCM com chave fora do banco) antes de
-- chegar aqui; o banco nunca vê o token em claro (RNF-10).
create table public.lojas_shopify (
  loja_id uuid primary key references public.lojas (id) on delete cascade,
  shop text not null unique check (shop ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
  token_cifrado text not null
    -- Barra o erro de gravar o token em claro (tokens da Shopify começam com `shp??_`).
    check (token_cifrado !~ '^shp[a-z]{2}_'),
  escopos text[] not null default '{}',
  instalado_em timestamptz not null default now(),
  -- Preenchido pelo webhook `app/uninstalled`.
  desinstalado_em timestamptz
);

-- Lojista: pessoa da marca que usa o painel da Loja (RF-801).
create table public.usuarios_loja (
  user_id uuid not null references auth.users (id) on delete cascade,
  loja_id uuid not null references public.lojas (id) on delete cascade,
  papel text not null default 'lojista' check (papel in ('lojista')),
  criado_em timestamptz not null default now(),
  primary key (user_id, loja_id)
);
create index usuarios_loja_loja_idx on public.usuarios_loja (loja_id);

-- Admin tone: Onboarding e Curadoria de cor em qualquer Loja. Só a API (service role) cria.
create table public.admins_tone (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

-- Usadas pelas políticas de RLS. `security definer` para ler `usuarios_loja` e `admins_tone` sem
-- cair no RLS dessas mesmas tabelas (recursão).
create function private.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins_tone where user_id = auth.uid());
$$;

create function private.lojas_do_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select loja_id from public.usuarios_loja where user_id = auth.uid();
$$;

revoke all on function private.eh_admin() from public;
revoke all on function private.lojas_do_usuario() from public;
grant execute on function private.eh_admin() to authenticated, service_role;
grant execute on function private.lojas_do_usuario() to authenticated, service_role;
