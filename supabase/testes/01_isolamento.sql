-- Isolamento por Loja (issue #13): o Lojista da Loja A não lê nem altera dados da Loja B; o Admin
-- tone vê todas; `anon` não vê nada; a API (service role) vê tudo.

begin;
\ir ajudantes.sql
\ir fixture.sql

-- ── Estrutura: vale também para tabelas que vierem depois ────────────────────
select testes.afirma(
  not exists (
    select 1 from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
  ),
  'Toda tabela de public tem RLS ligado'
);
select testes.afirma(
  not exists (
    select 1 from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'loja_id'
       and not exists (
         select 1 from pg_policies p
          where p.schemaname = 'public' and p.tablename = c.table_name and p.cmd in ('SELECT', 'ALL')
       )
  ),
  'Toda tabela com loja_id tem política de leitura'
);

-- ── Lojista A ────────────────────────────────────────────────────────────────
set local role authenticated;
select testes.entrar_como('00000000-0000-0000-0000-0000000000a1');

-- Envia a Devolução por tom de um item da própria Loja (CSV, RF-701)...
insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000008a1', 'mais_escuro', current_date, 'csv');

-- ...mas não da Loja B, nem fingindo ser da própria com item da outra.
select testes.espera_erro($$
  insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000008b0', 'outro', current_date, 'csv')
$$, '42501', 'Lojista A não envia Devolução da Loja B');
select testes.espera_erro($$
  insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem) values
    ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000008b1', 'outro', current_date, 'csv')
$$, '23503', 'Lojista A não envia Devolução de item da Loja B com o id da própria Loja');

-- Toda tabela com loja_id (lida do catálogo, para pegar tabelas novas): só linhas da Loja A, e as
-- da Loja A aparecem. Perfis ficam de fora do painel (testado abaixo).
do $$
declare
  tabela text;
  da_a bigint;
  de_outra bigint;
  vistas int := 0;
begin
  for tabela in
    select table_name from information_schema.columns
     where table_schema = 'public' and column_name = 'loja_id' and table_name <> 'perfis'
  loop
    vistas := vistas + 1;
    execute format(
      'select count(*) filter (where loja_id = %L), count(*) filter (where loja_id <> %L) from public.%I',
      '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', tabela
    ) into da_a, de_outra;
    perform testes.afirma(de_outra = 0, format('Lojista A não vê linhas de outra Loja em %s (viu %s)', tabela, de_outra));
    perform testes.afirma(da_a > 0, format('Lojista A vê as linhas da própria Loja em %s', tabela));
  end loop;
  perform testes.afirma(vistas >= 13, format('o laço passou pelas tabelas com loja_id (passou por %s)', vistas));
end;
$$;

select testes.afirma(
  (select array_agg(slug) from public.lojas) = '{loja-a}',
  'Lojista A vê só a Loja A'
);
select testes.afirma(
  not exists (select 1 from public.recomendacoes where id = '00000000-0000-0000-0000-0000000006b0'),
  'Lojista A não lê a Recomendação da Loja B nem pelo id'
);

-- Consulta do painel sem filtro de Loja (Resultados, RF-802): os números são só os da Loja A.
select testes.afirma(
  (select (count(distinct p.id), sum(i.preco * i.qtd))
     from public.pedidos p
     join public.pedido_itens i on i.loja_id = p.loja_id and i.pedido_id = p.id
    where i.recomendacao_id is not null) = (1::bigint, 129.90::numeric),
  'Pedidos atribuídos e receita do painel da Loja A não somam a Loja B'
);
select testes.afirma(
  (select array_agg(grupo || ':' || n order by grupo) from (
     select grupo, count(distinct visitante_id) as n from public.eventos where tipo = 'botao_elegivel' group by grupo
   ) g) = '{controle:1,tone:1}',
  'Visitantes expostos por grupo da Loja A não somam a Loja B'
);

-- Catálogo: a própria Linha e a Biblioteca de âncoras, nunca a Linha da Loja B.
select testes.afirma(
  (select array_agg(nome order by nome) from public.linhas) = '{"Base A","Base Âncora"}',
  'Lojista A vê a própria Linha e a Biblioteca de âncoras'
);
select testes.afirma(
  (select array_agg(codigo order by codigo) from public.tons) = '{220,230,240}',
  'Lojista A vê os Tons da própria Linha e da Biblioteca, não os da Loja B'
);

-- Minimização: Perfis e evidências não chegam ao painel.
select testes.afirma((select count(*) from public.perfis) = 0, 'Lojista não lê Perfis');
select testes.afirma((select count(*) from public.evidencias) = 0, 'Lojista não lê evidências');
select testes.afirma((select count(*) from public.admins_tone) = 0, 'Lojista não lê a lista de admins');

-- Solicitação de dados (issue #23): o Lojista lê a da própria Loja para entregar, mas só a API grava.
select testes.espera_erro($$
  delete from public.solicitacoes_de_dados
$$, '42501', 'Lojista não apaga Solicitação de dados');
select testes.espera_erro($$
  insert into public.solicitacoes_de_dados (loja_id, externo_id, cliente_externo_id, dados)
  values ('00000000-0000-0000-0000-00000000000a', 'x', 'y', '{}')
$$, '42501', 'Lojista não cria Solicitação de dados');

-- Token da Shopify: nem cifrado.
select testes.espera_erro(
  'select token_cifrado from public.lojas_shopify', '42501', 'Lojista não lê o token cifrado'
);
select testes.espera_erro(
  'select refresh_cifrado from public.lojas_shopify', '42501', 'Lojista não lê o refresh token cifrado'
);
select testes.afirma(
  (select count(*) from public.lojas_shopify where reautorizar_desde is null) = 1,
  'Lojista vê se a instalação da própria Loja precisa reautorizar'
);

-- Escritas: nada na Loja B (nem na própria, fora Devoluções).
select testes.espera_erro($$
  insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca) values
    ('00000000-0000-0000-0000-00000000000b', 'visitante-b-1', '00000000-0000-0000-0000-0000000002b0', 'quiz',
     '00000000-0000-0000-0000-0000000003b0', 'baixa')
$$, '42501', 'Lojista A não grava Recomendação na Loja B');
select testes.afirma(
  testes.linhas_afetadas($$update public.lojas set nome = 'invadida' where id = '00000000-0000-0000-0000-00000000000b'$$) = 0,
  'Lojista A não altera a Loja B'
);
select testes.afirma(
  testes.linhas_afetadas($$delete from public.eventos where loja_id = '00000000-0000-0000-0000-00000000000b'$$) = 0,
  'Lojista A não apaga eventos da Loja B'
);
select testes.afirma(
  testes.linhas_afetadas($$update public.lojas set controle_pct = 0$$) = 0,
  'Lojista não muda o Grupo de controle da própria Loja (só o Admin tone)'
);
select testes.espera_erro($$
  insert into public.admins_tone (user_id) values ('00000000-0000-0000-0000-0000000000a1')
$$, '42501', 'Lojista não se promove a Admin tone');

-- Nenhuma tabela aceita UPDATE ou DELETE do Lojista, nem nas linhas da própria Loja: ou o RLS não
-- alcança linha nenhuma, ou falta o privilégio.
do $$
declare
  tabela text;
  coluna text;
  n bigint;
begin
  for tabela, coluna in
    select distinct on (table_name) table_name, column_name from information_schema.columns
     where table_schema = 'public' and is_identity = 'NO'
     order by table_name, ordinal_position
  loop
    begin
      n := testes.linhas_afetadas(format('update public.%I set %I = %I', tabela, coluna, coluna));
      perform testes.afirma(n = 0, format('Lojista não altera %s (alterou %s)', tabela, n));
    exception when insufficient_privilege then null;
    end;
    begin
      n := testes.linhas_afetadas(format('delete from public.%I', tabela));
      perform testes.afirma(n = 0, format('Lojista não apaga em %s (apagou %s)', tabela, n));
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$$;

-- Catálogo compartilhado: o Lojista não escreve Marca, Linha da Biblioteca nem Tom.
select testes.espera_erro(
  $$insert into public.marcas (nome) values ('Marca Nova')$$, '42501', 'Lojista não cria Marca'
);
select testes.espera_erro($$
  insert into public.linhas (marca_id, nome) values ('00000000-0000-0000-0000-0000000001c0', 'Âncora falsa')
$$, '42501', 'Lojista não cria Linha na Biblioteca de âncoras');
select testes.espera_erro($$
  insert into public.tons (linha_id, codigo) values ('00000000-0000-0000-0000-0000000002a0', '999')
$$, '42501', 'Lojista não cria Tom nem na própria Linha');
select testes.espera_erro($$
  insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem) values
    ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000008a0', 'outro', current_date, 'api')
$$, '42501', 'Pelo painel a Devolução só entra como CSV');
select testes.espera_erro($$
  insert into public.usuarios_loja (user_id, loja_id) values
    ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b')
$$, '42501', 'Lojista A não se adiciona à Loja B');

-- ── Lojista B (simetria) ─────────────────────────────────────────────────────
select testes.entrar_como('00000000-0000-0000-0000-0000000000b1');
select testes.afirma((select array_agg(slug) from public.lojas) = '{loja-b}', 'Lojista B vê só a Loja B');
select testes.afirma(
  (select array_agg(distinct loja_id) from public.recomendacoes) = '{00000000-0000-0000-0000-00000000000b}',
  'Lojista B vê só Recomendações da Loja B'
);
select testes.afirma(
  not exists (select 1 from public.devolucoes where loja_id = '00000000-0000-0000-0000-00000000000a'),
  'Lojista B não vê a Devolução que o Lojista A enviou'
);

-- ── Usuário autenticado sem Loja ─────────────────────────────────────────────
select testes.entrar_como('00000000-0000-0000-0000-000000000099');
select testes.afirma((select count(*) from public.lojas) = 0, 'Usuário sem Loja não vê Lojas');
select testes.afirma((select count(*) from public.pedidos) = 0, 'Usuário sem Loja não vê Pedidos');
select testes.afirma(
  (select array_agg(nome) from public.linhas) = '{"Base Âncora"}',
  'Usuário sem Loja vê só a Biblioteca de âncoras'
);

-- ── Admin tone ───────────────────────────────────────────────────────────────
select testes.entrar_como('00000000-0000-0000-0000-0000000000ad');
select testes.afirma((select count(*) from public.lojas) = 2, 'Admin tone vê todas as Lojas');
select testes.afirma((select count(*) from public.recomendacoes) = 2, 'Admin tone vê Recomendações de todas');
select testes.afirma((select count(*) from public.perfis) = 2, 'Admin tone vê Perfis');
select testes.afirma(
  (select count(*) from public.solicitacoes_de_dados) = 2, 'Admin tone vê as Solicitações de dados de todas as Lojas'
);
select testes.afirma(
  testes.linhas_afetadas($$update public.lojas set controle_pct = 20 where slug = 'loja-b'$$) = 1,
  'Admin tone muda o Grupo de controle de qualquer Loja'
);
insert into public.linhas (marca_id, nome) values ('00000000-0000-0000-0000-0000000001c0', 'Outra Âncora');
select testes.espera_erro(
  'select token_cifrado from public.lojas_shopify', '42501', 'Admin tone também não lê o token cifrado pelo painel'
);
select testes.espera_erro(
  'select refresh_cifrado from public.lojas_shopify', '42501', 'Admin tone também não lê o refresh token pelo painel'
);
select testes.espera_erro($$
  insert into public.admins_tone (user_id) values ('00000000-0000-0000-0000-000000000099')
$$, '42501', 'Admin tone não cria outro admin pelo painel (só a API)');

-- ── anon ─────────────────────────────────────────────────────────────────────
reset role;
set local role anon;
do $$
declare
  tabela text;
begin
  for tabela in select tablename from pg_tables where schemaname = 'public' loop
    perform testes.espera_erro(format('select 1 from public.%I', tabela), '42501', format('anon não lê %s', tabela));
  end loop;
end;
$$;

-- ── API (service role) ───────────────────────────────────────────────────────
reset role;
set local role service_role;
select testes.afirma(
  (select count(*) from public.lojas_shopify where token_cifrado like 'v1:%') = 2,
  'API (service role) lê o token cifrado de todas as Lojas'
);
select testes.afirma((select count(*) from public.eventos) = 5, 'API (service role) vê todos os eventos');

reset role;
rollback;
