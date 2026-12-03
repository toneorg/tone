-- Tokens expiráveis da Shopify (issue #21). A Admin API recusa token offline que não vence (403
-- "Non-expiring access tokens are no longer accepted"): o access token vale 1 h e o refresh token,
-- 90 dias, e cada renovação devolve um par novo. Os dois chegam cifrados pela API (AES-GCM, mesmo
-- formato de `token_cifrado`); o banco nunca vê nenhum em claro (RNF-10).
alter table public.lojas_shopify
  add column token_expira_em timestamptz,
  add column refresh_cifrado text not null default ''
    -- Barra o erro de gravar o refresh token em claro (começa com `shprt_`).
    check (refresh_cifrado !~ '^shp[a-z]{2}_'),
  add column refresh_expira_em timestamptz,
  -- Refresh vencido ou recusado pela Shopify: a tone não fala mais com a Admin API dessa Loja até o
  -- Lojista abrir o app de novo (OAuth). A Loja continua no ar.
  add column reautorizar_desde timestamptz;

comment on column public.lojas_shopify.reautorizar_desde is
  'Quando a renovação do token falhou de vez; o próximo OAuth da Loja limpa.';

-- Tokens gravados antes daqui não vencem e a Shopify já os recusa: só um OAuth novo resolve.
update public.lojas_shopify
  set reautorizar_desde = now()
  where token_cifrado <> '' and desinstalado_em is null;

-- O painel pode mostrar que falta reautorizar; os tokens seguem fora do alcance dele.
grant select (reautorizar_desde) on public.lojas_shopify to authenticated;
