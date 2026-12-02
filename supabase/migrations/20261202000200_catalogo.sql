-- Catálogo: Marca, Linha, Tom (genérico de "produto com cor", G4) e o mapeamento para a Loja.
-- Semente: toneorg/widget@542cd9e:server/schema.sql (`lines`, `shades`, `products`) e
-- tone-research-docs/app:supabase/migrations/20261003000000_init.sql (`shades`).

create table public.marcas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  criado_em timestamptz not null default now()
);
create unique index marcas_nome_key on public.marcas (lower(nome));

create table public.linhas (
  id uuid primary key default gen_random_uuid(),
  marca_id uuid not null references public.marcas (id),
  nome text not null check (length(trim(nome)) > 0),
  -- O modelo serve a qualquer produto com cor; o MVP só aceita base (AGENTS.md). Abrir outra
  -- categoria é uma decisão nova e uma migration que amplia este check.
  categoria text not null default 'base' check (categoria in ('base')),
  -- Nula = Linha da Biblioteca de âncoras (de outra marca, curada pela tone).
  loja_id uuid references public.lojas (id) on delete cascade,
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- Alvo das chaves compostas que garantem que o que é da Loja aponta para Linha da mesma Loja.
  unique (loja_id, id),
  unique nulls not distinct (loja_id, marca_id, nome)
);
create index linhas_marca_idx on public.linhas (marca_id);

create trigger linhas_atualizado_em before update on public.linhas
  for each row execute function private.tocar_atualizado_em();

create table public.tons (
  id uuid primary key default gen_random_uuid(),
  linha_id uuid not null references public.linhas (id) on delete cascade,
  codigo text not null check (length(trim(codigo)) > 0),
  nome text,
  ean text check (ean ~ '^[0-9]{8,14}$'),
  -- Ordem dentro da Linha (posicao) e Profundidade normalizada (0 = mais clara, 1 = mais escura).
  posicao integer not null default 0,
  profundidade numeric(4, 3) check (profundidade between 0 and 1),
  subtom text check (subtom in ('frio', 'neutro', 'quente', 'oliva')),
  -- Cor de referência (ADR 0004): Lab D65, hex de onde veio, origem e confiança (0–1).
  -- Nulas até a Curadoria de cor.
  lab_l real check (lab_l between 0 and 100),
  lab_a real check (lab_a between -128 and 128),
  lab_b real check (lab_b between -128 and 128),
  hex text check (hex ~ '^#[0-9a-f]{6}$'),
  cor_origem text check (cor_origem in ('swatch', 'catalogo', 'medicao', 'manual')),
  cor_confianca numeric(3, 2) check (cor_confianca between 0 and 1),
  swatch_url text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (linha_id, codigo),
  -- Alvo da chave composta que obriga o Tom recomendado a ser da Linha da Recomendação.
  unique (linha_id, id),
  constraint tons_lab_completo check (num_nulls(lab_l, lab_a, lab_b) in (0, 3)),
  constraint tons_cor_com_origem check (lab_l is null or cor_origem is not null)
);

create trigger tons_atualizado_em before update on public.tons
  for each row execute function private.tocar_atualizado_em();

-- O Tom referenciado por uma linha com loja_id tem de ser de uma Linha da mesma Loja; com o argumento
-- 'biblioteca', vale também Linha da Biblioteca de âncoras (Âncora, RF-202). Chave estrangeira simples
-- não enxerga a Loja do Tom, que fica na Linha.
create function private.exigir_tom_da_loja()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  coluna text := tg_argv[0];
  aceita_biblioteca boolean := tg_argv[1] is not distinct from 'biblioteca';
  tom uuid := to_jsonb(new) ->> coluna;
  loja_do_tom uuid;
begin
  if tom is null then
    return new;
  end if;
  select l.loja_id into loja_do_tom from public.tons t join public.linhas l on l.id = t.linha_id where t.id = tom;
  if loja_do_tom is distinct from new.loja_id and not (aceita_biblioteca and loja_do_tom is null) then
    raise exception '%.% aponta para Tom de outra Loja', tg_table_name, coluna using errcode = '23503';
  end if;
  return new;
end;
$$;

-- Produto da plataforma da Loja mapeado para uma Linha da própria Loja (RF-103, RF-902).
create table public.produtos_loja (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  externo_id text not null,
  handle text,
  titulo text,
  -- Nula até o mapeamento; sem Linha, o loader não mostra o Botão.
  linha_id uuid,
  criado_em timestamptz not null default now(),
  unique (loja_id, externo_id),
  unique (loja_id, id),
  foreign key (loja_id, linha_id) references public.linhas (loja_id, id) on delete set null (linha_id)
);
create index produtos_loja_handle_idx on public.produtos_loja (loja_id, handle);
create index produtos_loja_linha_idx on public.produtos_loja (loja_id, linha_id);

-- Variante vendável da Loja, mapeada para um Tom.
create table public.variantes_loja (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references public.lojas (id) on delete cascade,
  externo_id text not null,
  sku text,
  produto_id uuid not null,
  tom_id uuid references public.tons (id) on delete set null,
  em_estoque boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (loja_id, externo_id),
  unique (loja_id, id),
  foreign key (loja_id, produto_id) references public.produtos_loja (loja_id, id) on delete cascade
);
create index variantes_loja_produto_idx on public.variantes_loja (loja_id, produto_id);
create index variantes_loja_tom_idx on public.variantes_loja (tom_id);
create index variantes_loja_sku_idx on public.variantes_loja (loja_id, sku) where sku is not null;

create trigger variantes_loja_atualizado_em before update on public.variantes_loja
  for each row execute function private.tocar_atualizado_em();
create trigger variantes_loja_tom_da_loja before insert or update of tom_id on public.variantes_loja
  for each row execute function private.exigir_tom_da_loja('tom_id');
