-- Visitante, Perfil, Recomendação e eventos do loader/Widget.

-- Visitante: id pseudônimo gerado pelo loader no domínio da Loja (ADR 0003). Só existe dentro de
-- uma Loja, por isso a chave é (loja_id, id).
create table public.visitantes (
  loja_id uuid not null references public.lojas (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{8,64}$'),
  -- Sorteio do Grupo de controle por hash do id (ADR 0006, RF-105).
  grupo public.grupo not null,
  -- Id da cliente logada na plataforma da Loja, quando o loader consegue ler (RF-401).
  cliente_externo_id text,
  criado_em timestamptz not null default now(),
  visto_em timestamptz not null default now(),
  primary key (loja_id, id),
  -- Alvo das chaves que obrigam eventos e Pedidos a carregar o grupo do próprio Visitante.
  unique (loja_id, id, grupo)
);
create index visitantes_cliente_idx on public.visitantes (loja_id, cliente_externo_id)
  where cliente_externo_id is not null;

-- Perfil (RF-401, RF-402): só existe com consentimento; guarda Âncora, respostas do Quiz e
-- correções das Perguntas de acerto. Nunca um rótulo de cor ou tom de pele.
create table public.perfis (
  loja_id uuid not null,
  visitante_id text not null,
  consentido_em timestamptz not null,
  ancora_tom_id uuid references public.tons (id) on delete set null,
  -- As chaves do Quiz são validadas na API (packages/contracts). Aqui fica a última barreira de
  -- minimização: nenhuma chave, em qualquer nível, fala de pele ou de escala de pele (RF-204).
  quiz jsonb check (
    jsonb_typeof(quiz) = 'object'
    and not jsonb_path_exists(
      quiz, '$.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "pele|skin|fitzpatrick|monk" flag "i")'
    )
  ),
  correcoes jsonb not null default '[]' check (jsonb_typeof(correcoes) = 'array'),
  atualizado_em timestamptz not null default now(),
  -- Retenção de 180 dias desde o último uso (RF-402); a API renova a cada uso.
  expira_em timestamptz not null default now() + interval '180 days',
  primary key (loja_id, visitante_id),
  foreign key (loja_id, visitante_id) references public.visitantes (loja_id, id) on delete cascade
);
create index perfis_ancora_idx on public.perfis (ancora_tom_id);
create index perfis_expira_idx on public.perfis (expira_em);

create trigger perfis_atualizado_em before update on public.perfis
  for each row execute function private.tocar_atualizado_em();
create trigger perfis_ancora_da_loja before insert or update of ancora_tom_id on public.perfis
  for each row execute function private.exigir_tom_da_loja('ancora_tom_id', 'biblioteca');

create table public.recomendacoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  visitante_id text not null,
  linha_id uuid not null,
  entrada text not null check (entrada in ('ancora', 'quiz')),
  -- O Tom citado como Âncora, para "marcas e Linhas mais citadas" (RF-803). Nulo quando a entrada é
  -- o Quiz ou quando a API não guarda (sem consentimento, RF-201).
  ancora_tom_id uuid references public.tons (id) on delete set null,
  tom_id uuid,
  -- Até 2 Tons alternativos da mesma Linha (a API garante a Linha; aqui só tamanho e repetição).
  alternativas uuid[] not null default '{}' check (cardinality(alternativas) <= 2 and not (tom_id = any (alternativas))),
  confianca text check (confianca in ('alta', 'media', 'baixa')),
  sem_tom boolean not null default false,
  -- Recomendação cobrada (RF-307): no máximo uma por Linha por Visitante por dia (índice abaixo).
  cobrada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (loja_id, id),
  foreign key (loja_id, visitante_id) references public.visitantes (loja_id, id) on delete cascade,
  foreign key (loja_id, linha_id) references public.linhas (loja_id, id),
  foreign key (linha_id, tom_id) references public.tons (linha_id, id),
  constraint recomendacoes_ancora_so_com_ancora check (entrada = 'ancora' or ancora_tom_id is null),
  -- Sem tom não tem Tom nem Confiança; com Tom, a Confiança é obrigatória (RF-303, RF-304).
  constraint recomendacoes_tom_ou_sem_tom check (
    (sem_tom and tom_id is null and confianca is null and alternativas = '{}')
    or (not sem_tom and tom_id is not null and confianca is not null)
  )
);
create index recomendacoes_painel_idx on public.recomendacoes (loja_id, criado_em);
create index recomendacoes_linha_idx on public.recomendacoes (loja_id, linha_id, criado_em);
create index recomendacoes_visitante_idx on public.recomendacoes (loja_id, visitante_id, criado_em desc);
create index recomendacoes_tom_idx on public.recomendacoes (tom_id);
create index recomendacoes_ancora_idx on public.recomendacoes (ancora_tom_id) where ancora_tom_id is not null;
create trigger recomendacoes_ancora_da_loja before insert or update of ancora_tom_id on public.recomendacoes
  for each row execute function private.exigir_tom_da_loja('ancora_tom_id', 'biblioteca');
create unique index recomendacoes_cobrada_por_dia_key on public.recomendacoes (
  loja_id, visitante_id, linha_id, ((criado_em at time zone 'America/Sao_Paulo')::date)
) where cobrada;

-- Eventos do loader e do Widget com o grupo do Visitante (ADR 0006: Uplift precisa do grupo).
-- Tipos são definidos em packages/contracts; aqui só o formato.
create table public.eventos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references public.lojas (id) on delete cascade,
  visitante_id text not null,
  grupo public.grupo not null,
  tipo text not null check (tipo ~ '^[a-z][a-z_]{2,39}$'),
  linha_id uuid,
  recomendacao_id uuid,
  em timestamptz not null default now(),
  foreign key (loja_id, visitante_id, grupo) references public.visitantes (loja_id, id, grupo) on delete cascade,
  foreign key (loja_id, linha_id) references public.linhas (loja_id, id) on delete set null (linha_id),
  foreign key (loja_id, recomendacao_id) references public.recomendacoes (loja_id, id)
    on delete set null (recomendacao_id)
);
create index eventos_painel_idx on public.eventos (loja_id, tipo, em);
create index eventos_visitante_idx on public.eventos (loja_id, visitante_id, em);
create index eventos_linha_idx on public.eventos (loja_id, linha_id) where linha_id is not null;
create index eventos_recomendacao_idx on public.eventos (loja_id, recomendacao_id) where recomendacao_id is not null;
