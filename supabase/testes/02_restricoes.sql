-- Restrições do modelo: categoria genérica, privacidade do Perfil, token cifrado, integridade entre
-- Lojas, Recomendação cobrada uma vez por dia e o que sobra ao apagar um Visitante.

begin;
\ir ajudantes.sql
\ir fixture.sql

-- ── Tom genérico de "produto com cor" (G4) ───────────────────────────────────
select testes.afirma(
  (select bool_and(categoria = 'base') from public.linhas),
  'Linha nasce na categoria base'
);
select testes.espera_erro($$
  insert into public.linhas (marca_id, nome, categoria) values ('00000000-0000-0000-0000-0000000001c0', 'Corretivo X', 'corretivo')
$$, '23514', 'Outra categoria além de base exige decisão nova');

-- ── Privacidade (ADR 0003, RF-402) ───────────────────────────────────────────
select testes.afirma(
  not exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and column_name ~ '(pele|skin|foto|photo|selfie|imagem_rosto|monk|fitzpatrick|etnia|raca)'
  ),
  'Nenhuma coluna guarda foto, pele ou rótulo de pele'
);
select testes.espera_erro($$
  update public.perfis set quiz = '{"tom_pele": "medio"}' where visitante_id = 'visitante-b-1'
$$, '23514', 'Perfil não guarda rótulo de pele no Quiz');
select testes.espera_erro($$
  update public.perfis set quiz = '{"respostas": {"Cor_Da_Pele": "x"}}' where visitante_id = 'visitante-b-1'
$$, '23514', 'Perfil não guarda rótulo de pele nem aninhado ou em maiúsculas');
select testes.espera_erro($$
  update public.perfis set quiz = '{"respostas": {"Skin_Tone": 3}}' where visitante_id = 'visitante-b-1'
$$, '23514', 'Nem aninhado nem com outra caixa');
select testes.espera_erro($$
  update public.perfis set quiz = '{"pele": "clara"}' where visitante_id = 'visitante-b-1'
$$, '23514', 'Perfil não guarda a chave "pele" sozinha');
select testes.espera_erro($$
  update public.perfis set quiz = '{"escalaMonk": 5}' where visitante_id = 'visitante-b-1'
$$, '23514', 'Perfil não guarda escala de pele');
select testes.afirma(
  testes.linhas_afetadas($$
    update public.perfis
       set quiz = '{"sol": "bronzeia", "joias": "douradas", "tipoDePele": "oleosa", "basesFicam": "claras", "cobertura": "media"}'
     where visitante_id = 'visitante-b-1'
  $$) = 1,
  'Perfil guarda as 5 respostas do Quiz do motor, inclusive tipoDePele (RF-204)'
);
select testes.espera_erro($$
  insert into public.lojas_shopify (loja_id, shop, token_cifrado)
  select id, 'loja-c.myshopify.com', 'v1:iv-c:cifrado-c' from public.lojas where slug = 'loja-a'
$$, '23505', 'Uma instalação Shopify por Loja');
select testes.espera_erro($$
  update public.lojas_shopify set token_cifrado = 'shp' || 'at_' || repeat('0', 16) where shop = 'loja-a.myshopify.com'
$$, '23514', 'Token da Shopify em claro é recusado');
select testes.espera_erro($$
  update public.lojas_shopify set refresh_cifrado = 'shp' || 'rt_' || repeat('0', 16) where shop = 'loja-a.myshopify.com'
$$, '23514', 'Refresh token da Shopify em claro é recusado');

-- ── Integridade entre Lojas ──────────────────────────────────────────────────
select testes.espera_erro($$
  update public.produtos_loja set linha_id = '00000000-0000-0000-0000-0000000002b0' where externo_id = 'p-a'
$$, '23503', 'Produto da Loja A não mapeia para Linha da Loja B');
select testes.espera_erro($$
  update public.produtos_loja set linha_id = '00000000-0000-0000-0000-0000000002c0' where externo_id = 'p-a'
$$, '23503', 'Produto da Loja não mapeia para Linha da Biblioteca de âncoras');
select testes.espera_erro($$
  insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca) values
    ('00000000-0000-0000-0000-00000000000a', 'visitante-b-1', '00000000-0000-0000-0000-0000000002a0', 'quiz',
     '00000000-0000-0000-0000-0000000003a0', 'baixa')
$$, '23503', 'Recomendação da Loja A não usa Visitante da Loja B');
select testes.espera_erro($$
  update public.variantes_loja set tom_id = '00000000-0000-0000-0000-0000000003b0' where externo_id = 'v-a-230'
$$, '23503', 'Variante da Loja A não aponta para Tom da Loja B');
select testes.espera_erro($$
  update public.perfis set ancora_tom_id = '00000000-0000-0000-0000-0000000003a0' where visitante_id = 'visitante-b-1'
$$, '23503', 'Âncora do Perfil não é Tom de outra Loja');
update public.perfis set ancora_tom_id = '00000000-0000-0000-0000-0000000003c0' where visitante_id = 'visitante-b-1';
select testes.espera_erro($$
  update public.recomendacoes set tom_id = '00000000-0000-0000-0000-0000000003c0' where id = '00000000-0000-0000-0000-0000000006a0'
$$, '23503', 'Tom recomendado é da Linha da Recomendação');
select testes.espera_erro($$
  insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id) values
    ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'tone', 'botao_visto', '00000000-0000-0000-0000-0000000002b0')
$$, '23503', 'Evento da Loja A não cita Linha da Loja B');
select testes.espera_erro($$
  insert into public.eventos (loja_id, visitante_id, grupo, tipo) values
    ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'controle', 'botao_elegivel')
$$, '23503', 'Evento carrega o grupo do próprio Visitante (Uplift)');
select testes.espera_erro($$
  update public.pedidos set grupo = 'controle' where externo_id = '1001'
$$, '23503', 'Pedido carrega o grupo do próprio Visitante (Uplift)');
select testes.espera_erro($$
  insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, qtd, preco) values
    ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000007a0', 'x', 1, 1)
$$, '23503', 'Item não pertence a Pedido de outra Loja');
select testes.espera_erro($$
  update public.variantes_loja set tom_id = '00000000-0000-0000-0000-0000000003b0' where externo_id = 'v-a-230'
$$, '23503', 'Variante da Loja A não aponta para Tom da Loja B');
select testes.espera_erro($$
  update public.variantes_loja set tom_id = '00000000-0000-0000-0000-0000000003c0' where externo_id = 'v-a-230'
$$, '23503', 'Variante não aponta para Tom da Biblioteca de âncoras');
select testes.espera_erro($$
  update public.perfis set ancora_tom_id = '00000000-0000-0000-0000-0000000003b0' where visitante_id = 'visitante-a-1'
$$, '23503', 'Âncora do Perfil da Loja A não é Tom da Loja B');
update public.perfis set ancora_tom_id = '00000000-0000-0000-0000-0000000003a1' where visitante_id = 'visitante-a-1';
select testes.espera_erro($$
  update public.recomendacoes set tom_id = '00000000-0000-0000-0000-0000000003b0', alternativas = '{}'
   where id = '00000000-0000-0000-0000-0000000006a0'
$$, '23503', 'Tom recomendado é da Linha da Recomendação');
select testes.espera_erro($$
  update public.recomendacoes set alternativas = '{00000000-0000-0000-0000-0000000003a0}'
   where id = '00000000-0000-0000-0000-0000000006a0'
$$, '23514', 'Alternativa não repete o Tom recomendado');
select testes.espera_erro($$
  insert into public.eventos (loja_id, visitante_id, grupo, tipo) values
    ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'controle', 'botao_visto')
$$, '23503', 'Evento carrega o grupo do próprio Visitante');
select testes.espera_erro($$
  update public.pedidos set grupo = 'controle' where externo_id = '1001'
$$, '23503', 'Pedido carrega o grupo do próprio Visitante');
select testes.espera_erro($$
  update public.pedidos set grupo = null where externo_id = '1001'
$$, '23514', 'Pedido com Visitante tem grupo');

-- ── Domínios ─────────────────────────────────────────────────────────────────
select testes.espera_erro(
  $$update public.lojas set controle_pct = 60 where slug = 'loja-a'$$, '23514', 'Grupo de controle até 50%'
);
select testes.espera_erro(
  $$update public.visitantes set grupo = 'b' where id = 'visitante-a-1'$$, '23514', 'Grupo é tone ou controle'
);
select testes.espera_erro(
  $$update public.acertos set exibicoes = 3$$, '23514', 'Pergunta de acerto aparece no máximo 2 vezes (RF-605)'
);
select testes.espera_erro(
  $$update public.uso_mensal set mes = '2026-12-02'$$, '23514', 'uso_mensal é por mês (dia 1)'
);
select testes.espera_erro($$
  update public.recomendacoes set sem_tom = true where id = '00000000-0000-0000-0000-0000000006a0'
$$, '23514', 'Sem tom não carrega Tom recomendado');
select testes.espera_erro($$
  update public.recomendacoes set alternativas = array[tom_id] where id = '00000000-0000-0000-0000-0000000006a0'
$$, '23514', 'Alternativa não repete o Tom recomendado');
select testes.espera_erro(
  $$update public.acertos set exibicoes = 0$$, '23514', 'Exibição da Pergunta de acerto tem data'
);
select testes.espera_erro($$
  update public.tons set lab_a = null where codigo = '230'
$$, '23514', 'Cor de referência tem L*, a* e b* juntos');

-- ── Recomendação cobrada: uma por Linha por Visitante por dia (RF-307) ───────
select testes.espera_erro($$
  insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca, cobrada) values
    ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', '00000000-0000-0000-0000-0000000002a0', 'quiz',
     '00000000-0000-0000-0000-0000000003a1', 'baixa', true)
$$, '23505', 'Segunda Recomendação cobrada no mesmo dia é recusada');
insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca, cobrada) values
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', '00000000-0000-0000-0000-0000000002a0', 'quiz',
   '00000000-0000-0000-0000-0000000003a1', 'baixa', false);
insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca, cobrada, criado_em) values
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', '00000000-0000-0000-0000-0000000002a0', 'quiz',
   '00000000-0000-0000-0000-0000000003a1', 'baixa', true, now() + interval '1 day');

-- ── Apagar o Visitante (RF-404, `customers/redact`) ──────────────────────────
delete from public.visitantes where loja_id = '00000000-0000-0000-0000-00000000000a' and id = 'visitante-a-1';
select testes.afirma(
  not exists (select 1 from public.perfis where visitante_id = 'visitante-a-1'),
  'Apagar o Visitante apaga o Perfil'
);
select testes.afirma(
  not exists (select 1 from public.recomendacoes where visitante_id = 'visitante-a-1')
  and not exists (select 1 from public.eventos where visitante_id = 'visitante-a-1'),
  'Apagar o Visitante apaga Recomendações e eventos dele'
);
select testes.afirma(
  (select (visitante_id is null and grupo = 'tone') from public.pedidos where externo_id = '1001'),
  'O Pedido fica, sem o Visitante e com o grupo (Uplift)'
);
select testes.afirma(
  (select recomendacao_id is null from public.pedido_itens where id = '00000000-0000-0000-0000-0000000008a0'),
  'O item do Pedido perde o vínculo com a Recomendação apagada'
);
select testes.afirma(
  (select recomendacoes_cobradas from public.uso_mensal where loja_id = '00000000-0000-0000-0000-00000000000a') = 1,
  'O consumo da Faixa não muda ao apagar o Visitante'
);

rollback;
