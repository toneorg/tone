-- Base do banco da tone (docs/arquitetura.md, "Modelo de dados").
--
-- Quem acessa:
-- - A API (apps/api) conecta como dona das tabelas ou `service_role`, que ignoram RLS. É o caminho
--   do runtime público, dos webhooks e da ferramenta do Admin tone.
-- - As consultas do painel rodam com o JWT do Lojista: a API abre a transação com
--   `set local role authenticated` e `set_config('request.jwt.claims', <claims>, true)`, e o RLS
--   (migration *_rls.sql) limita cada linha à Loja do usuário. Admin tone vê todas.
-- - `anon` não lê nem escreve nada.
--
-- Privacidade (ADR 0003, RF-402, G26): nenhuma coluna guarda foto, cor ou tom de pele, nem rótulo
-- de pele. O Perfil só guarda Âncora, respostas do Quiz e correções das Perguntas de acerto.

-- Funções internas (RLS e gatilhos) ficam fora do schema exposto pela API REST do Supabase.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Tabela nova não nasce acessível pelo painel nem pela API REST: `anon` nunca acessa, e
-- `authenticated` só recebe privilégio por grant explícito numa migration (junto com o RLS).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Grupo do Visitante no sorteio do Grupo de controle (ADR 0006).
create domain public.grupo as text check (value in ('tone', 'controle'));

create function private.tocar_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;
