-- Token de API da Loja (issue #26, RF-701): a Loja manda Devoluções por tom pelo próprio sistema
-- (`POST /v1/devolucoes` com `Authorization: Bearer tone_sk_…`). Só a API lê e escreve: a tabela
-- fica em `private`, fora do PostgREST e do painel. O banco guarda o SHA-256 do token, nunca o token;
-- o token tem 256 bits aleatórios, então um hash rápido basta.

create table private.tokens_api (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  -- Para que serve (ex.: "ERP"), para quem administra os tokens.
  nome text not null check (length(trim(nome)) > 0),
  -- Começo do token (`tone_sk_` + 4), para reconhecer qual é sem guardar o segredo.
  prefixo text not null check (prefixo ~ '^tone_sk_[A-Za-z0-9_-]{4}$'),
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now(),
  revogado_em timestamptz
);
create index tokens_api_loja_idx on private.tokens_api (loja_id);

revoke all on private.tokens_api from public, anon, authenticated;
grant all on private.tokens_api to service_role;
