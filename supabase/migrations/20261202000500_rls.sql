-- Isolamento por Loja (RNF-10, RF-801): RLS em todas as tabelas.
--
-- - Lojista (`authenticated` com linha em `usuarios_loja`): lê só as linhas da própria Loja; escreve
--   só Devoluções por tom (upload de CSV, RF-701). As outras escritas do painel passam pela API.
-- - Admin tone (`authenticated` com linha em `admins_tone`): lê e escreve tudo, menos o token da
--   Shopify e a tabela de admins.
-- - `service_role` e a dona das tabelas (a API) ignoram RLS. `anon`: nada.

-- ── Privilégios de tabela (o RLS filtra as linhas depois) ────────────────────

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Ninguém do painel lê o token cifrado; o status da instalação usa as outras colunas.
revoke all on public.lojas_shopify from authenticated;
grant select (loja_id, shop, escopos, instalado_em, desinstalado_em) on public.lojas_shopify to authenticated;

-- Admins só são criados pela API (service role).
revoke insert, update, delete on public.admins_tone from authenticated;

-- ── Políticas ────────────────────────────────────────────────────────────────

-- Tabelas com loja_id: Lojista lê as da própria Loja, Admin tone lê e escreve todas.
do $$
declare
  tabela text;
begin
  foreach tabela in array array[
    'usuarios_loja', 'produtos_loja', 'variantes_loja', 'visitantes', 'recomendacoes', 'eventos',
    'pedidos', 'pedido_itens', 'acertos', 'devolucoes', 'uso_mensal'
  ] loop
    execute format('alter table public.%I enable row level security', tabela);
    execute format(
      'create policy le_da_loja on public.%I for select to authenticated
         using ((select private.eh_admin()) or loja_id in (select private.lojas_do_usuario()))',
      tabela
    );
    execute format(
      'create policy admin_escreve on public.%I for all to authenticated
         using ((select private.eh_admin())) with check ((select private.eh_admin()))',
      tabela
    );
  end loop;
end;
$$;

-- Lojista envia Devoluções por tom da própria Loja (CSV no painel, RF-701).
create policy lojista_envia on public.devolucoes for insert to authenticated
  with check (origem = 'csv' and loja_id in (select private.lojas_do_usuario()));

-- Tabelas só da tone: Perfis (minimização, RF-402) e evidências entre Lojas.
alter table public.perfis enable row level security;
create policy admin_tudo on public.perfis for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

alter table public.evidencias enable row level security;
create policy admin_tudo on public.evidencias for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

alter table public.lojas enable row level security;
create policy le_a_propria on public.lojas for select to authenticated
  using ((select private.eh_admin()) or id in (select private.lojas_do_usuario()));
create policy admin_escreve on public.lojas for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

alter table public.lojas_shopify enable row level security;
create policy le_da_loja on public.lojas_shopify for select to authenticated
  using ((select private.eh_admin()) or loja_id in (select private.lojas_do_usuario()));

alter table public.admins_tone enable row level security;
create policy le_admins on public.admins_tone for select to authenticated
  using (user_id = (select auth.uid()) or (select private.eh_admin()));

-- Catálogo: marcas e a Biblioteca de âncoras (Linhas sem Loja) são visíveis a quem entra no
-- painel, para nomear as Âncoras citadas (RF-803). Linhas e Tons de uma Loja, só para ela.
alter table public.marcas enable row level security;
create policy le_todas on public.marcas for select to authenticated using (true);
create policy admin_escreve on public.marcas for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

alter table public.linhas enable row level security;
create policy le_biblioteca_e_da_loja on public.linhas for select to authenticated
  using (loja_id is null or (select private.eh_admin()) or loja_id in (select private.lojas_do_usuario()));
create policy admin_escreve on public.linhas for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

alter table public.tons enable row level security;
-- A subconsulta em `linhas` passa pelo RLS de `linhas`: o Tom é visível se a Linha for.
create policy le_da_linha_visivel on public.tons for select to authenticated
  using (exists (select 1 from public.linhas l where l.id = tons.linha_id));
create policy admin_escreve on public.tons for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));
