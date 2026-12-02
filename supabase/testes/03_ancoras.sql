-- Biblioteca de âncoras (issue #12): a semente gerada de data/ancoras carrega nas tabelas do modelo,
-- duas vezes sem duplicar, só como Linhas sem Loja e com origem em toda Cor de referência.

begin;
\ir ajudantes.sql

create temporary table antes as
  select (select count(*) from public.linhas where loja_id is not null) as linhas_de_loja,
    (select count(*) from public.tons) as tons;

\ir ../semente/ancoras.sql

create temporary table depois_da_primeira as
  select (select count(*) from public.linhas) as linhas, (select count(*) from public.tons) as tons;

select testes.afirma(
  (select count(*) from public.linhas where loja_id is null) >= 28,
  'A Biblioteca de âncoras tem pelo menos 28 Linhas'
);
select testes.afirma(
  (select bool_and(not ativa) from public.linhas where loja_id is null),
  'Linhas coletadas entram inativas até a Curadoria de cor'
);
select testes.afirma(
  (select count(*) from public.linhas where loja_id is not null) = (select linhas_de_loja from antes),
  'A semente só cria Linhas da Biblioteca (sem Loja)'
);
select testes.afirma(
  not exists (
    select 1 from public.tons t join public.linhas l on l.id = t.linha_id
    where l.loja_id is null and (t.cor_origem is null or t.lab_l is null or t.hex is null)
  ),
  'Todo Tom da Biblioteca tem Cor de referência com origem'
);
select testes.afirma(
  not exists (
    select 1 from public.linhas l where l.loja_id is null
      and not exists (select 1 from public.tons t where t.linha_id = l.id)
  ),
  'Toda Linha da Biblioteca tem Tons'
);

-- A Curadoria de cor pode ativar uma Linha; outra carga preserva essa decisão.
update public.linhas set ativa = true
where id = (select id from public.linhas where loja_id is null order by nome limit 1);
update public.tons set hex = '#123456'
where linha_id in (select id from public.linhas where loja_id is null and ativa);

-- De novo: nada duplica.
\ir ../semente/ancoras.sql

select testes.afirma(
  (select count(*) from public.linhas where loja_id is null and ativa) = 1,
  'Outra carga preserva a ativação feita pela Curadoria de cor'
);
select testes.afirma(
  not exists (
    select 1 from public.tons t join public.linhas l on l.id = t.linha_id
    where l.loja_id is null and l.ativa and t.hex <> '#123456'
  ),
  'Outra carga não sobrescreve a Cor de referência de uma Linha já aprovada'
);

select testes.afirma(
  (select (count(*)) from public.linhas) = (select linhas from depois_da_primeira)
  and (select count(*) from public.tons) = (select tons from depois_da_primeira),
  'Carregar a semente de novo não duplica Linhas nem Tons'
);
select testes.afirma(
  (select tons from depois_da_primeira) > (select tons from antes),
  'A semente carrega Tons'
);

rollback;
