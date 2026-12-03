-- Solicitação de dados (issue #23, RNF-09): o que a tone guarda de uma Cliente numa Loja, montado
-- quando a Shopify manda `customers/data_request`. A tone não manda e-mail: o Admin tone (ou o
-- Lojista, pelo painel) lê daqui e entrega à Loja, que é a controladora e responde à Cliente.
-- Guarda dado pessoal, por isso vence em 30 dias (prazo da Loja para responder) e sai junto com a
-- Cliente (`customers/redact`) e com a Loja (`shop/redact`).

create table public.solicitacoes_de_dados (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  -- `data_request.id` da Shopify: a mesma solicitação reenviada não duplica.
  externo_id text not null,
  -- Id da cliente na plataforma (o mesmo de `visitantes.cliente_externo_id`). Nunca e-mail nem telefone.
  cliente_externo_id text not null,
  dados jsonb not null check (jsonb_typeof(dados) = 'object'),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '30 days',
  unique (loja_id, externo_id)
);
create index solicitacoes_de_dados_cliente_idx on public.solicitacoes_de_dados (loja_id, cliente_externo_id);
create index solicitacoes_de_dados_expira_idx on public.solicitacoes_de_dados (expira_em);

-- Só a API escreve; o Lojista lê as da própria Loja e o Admin tone lê todas.
alter table public.solicitacoes_de_dados enable row level security;
revoke all on public.solicitacoes_de_dados from anon, authenticated;
grant select on public.solicitacoes_de_dados to authenticated;
grant all on public.solicitacoes_de_dados to service_role;
create policy le_da_loja on public.solicitacoes_de_dados for select to authenticated
  using ((select private.eh_admin()) or loja_id in (select private.lojas_do_usuario()));
