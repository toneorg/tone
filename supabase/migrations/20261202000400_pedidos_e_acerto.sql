-- Pedido, atribuição, Pergunta de acerto, Devolução por tom, evidências e uso da Faixa.

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  externo_id text not null,
  origem text not null check (origem in ('shopify', 'script')),
  -- Visitante e grupo vindos dos atributos de carrinho ou do cookie (RF-501, RF-502, RF-503).
  -- Apagar o Visitante não apaga o Pedido: só desliga o id; o grupo fica para o Uplift.
  visitante_id text,
  cliente_externo_id text,
  grupo public.grupo,
  total numeric(12, 2) not null check (total >= 0),
  moeda text not null default 'BRL' check (moeda ~ '^[A-Z]{3}$'),
  criado_em timestamptz not null default now(),
  -- Data de entregue pelo rastreio (RF-504); abre a janela da Pergunta de acerto.
  entregue_em timestamptz,
  unique (loja_id, externo_id),
  unique (loja_id, id),
  -- O grupo tem de ser o do Visitante; com o Visitante apagado, o grupo fica.
  foreign key (loja_id, visitante_id, grupo) references public.visitantes (loja_id, id, grupo)
    on delete set null (visitante_id),
  constraint pedidos_visitante_com_grupo check (visitante_id is null or grupo is not null)
);
create index pedidos_painel_idx on public.pedidos (loja_id, criado_em);
create index pedidos_visitante_idx on public.pedidos (loja_id, visitante_id) where visitante_id is not null;
create index pedidos_cliente_idx on public.pedidos (loja_id, cliente_externo_id) where cliente_externo_id is not null;

-- Item do Pedido. Com recomendacao_id, o Pedido é um Pedido atribuído.
create table public.pedido_itens (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  pedido_id uuid not null,
  -- Id da variante na plataforma, sempre; variante_id quando ela está no catálogo mapeado.
  variante_externo_id text not null,
  variante_id uuid,
  qtd integer not null check (qtd > 0),
  preco numeric(12, 2) not null check (preco >= 0),
  recomendacao_id uuid,
  unique (loja_id, id),
  foreign key (loja_id, pedido_id) references public.pedidos (loja_id, id) on delete cascade,
  foreign key (loja_id, variante_id) references public.variantes_loja (loja_id, id) on delete set null (variante_id),
  foreign key (loja_id, recomendacao_id) references public.recomendacoes (loja_id, id)
    on delete set null (recomendacao_id)
);
create index pedido_itens_pedido_idx on public.pedido_itens (loja_id, pedido_id);
create index pedido_itens_variante_idx on public.pedido_itens (loja_id, variante_id) where variante_id is not null;
create index pedido_itens_recomendacao_idx on public.pedido_itens (loja_id, recomendacao_id)
  where recomendacao_id is not null;

-- Pergunta de acerto por item atribuído (RF-601 a RF-606).
create table public.acertos (
  pedido_item_id uuid primary key,
  loja_id uuid not null,
  exibicoes smallint not null default 0 check (exibicoes between 0 and 2),
  ultima_exibicao timestamptz,
  resposta text check (resposta in (
    'certo', 'mais_claro', 'mais_escuro',
    'subtom_amarelado', 'subtom_rosado', 'subtom_acinzentado',
    'ainda_nao_usei'
  )),
  respondido_em timestamptz,
  -- A Cliente fechou o cartão: não pergunta de novo (RF-605).
  fechado boolean not null default false,
  criado_em timestamptz not null default now(),
  foreign key (loja_id, pedido_item_id) references public.pedido_itens (loja_id, id) on delete cascade,
  constraint acertos_resposta_com_data check ((resposta is null) = (respondido_em is null)),
  constraint acertos_exibicao_com_data check ((exibicoes = 0) = (ultima_exibicao is null))
);
create index acertos_loja_idx on public.acertos (loja_id, respondido_em);

-- Devolução por tom informada pela Loja (RF-701). Uma por item; prevalece sobre a Pergunta de
-- acerto do mesmo item no Acerto de tom (RF-702).
create table public.devolucoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null,
  pedido_item_id uuid not null unique,
  motivo text not null check (motivo in ('mais_claro', 'mais_escuro', 'subtom', 'outro')),
  data date not null,
  origem text not null check (origem in ('api', 'csv')),
  criado_em timestamptz not null default now(),
  foreign key (loja_id, pedido_item_id) references public.pedido_itens (loja_id, id) on delete cascade
);
create index devolucoes_loja_idx on public.devolucoes (loja_id, data);

-- Evidência para a relação Âncora→Tom (RF-606), interna da tone: vem de várias Lojas e só o
-- Admin tone e a API leem.
create table public.evidencias (
  id bigint generated always as identity primary key,
  ancora_tom_id uuid not null references public.tons (id) on delete cascade,
  tom_id uuid not null references public.tons (id) on delete cascade,
  sinal smallint not null check (sinal in (-1, 1)),
  origem text not null check (origem in ('acerto', 'devolucao')),
  pedido_item_id uuid references public.pedido_itens (id) on delete set null,
  em timestamptz not null default now()
);
create index evidencias_par_idx on public.evidencias (ancora_tom_id, tom_id);
create index evidencias_tom_idx on public.evidencias (tom_id);
create index evidencias_item_idx on public.evidencias (pedido_item_id) where pedido_item_id is not null;

-- Contador de Recomendações cobradas por mês, para a Faixa (RF-804). Fica mesmo que Visitantes e
-- Recomendações sejam apagados (LGPD).
create table public.uso_mensal (
  loja_id uuid not null references public.lojas (id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  recomendacoes_cobradas integer not null default 0 check (recomendacoes_cobradas >= 0),
  primary key (loja_id, mes)
);
