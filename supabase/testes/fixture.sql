-- Duas Lojas (A e B) com uma linha em cada tabela, um Lojista em cada, um Admin tone e um usuário
-- sem Loja. Roda como dona das tabelas (ignora RLS). Ids fixos para ler os testes com facilidade:
--   Lojas:   A = ...0a, B = ...0b
--   Usuários: Lojista A = ...a1, Lojista B = ...b1, Admin = ...ad, sem Loja = ...99

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'lojista-a@exemplo.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'lojista-b@exemplo.com'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@exemplo.com'),
  ('00000000-0000-0000-0000-000000000099', 'sem-loja@exemplo.com');

insert into public.lojas (id, slug, nome, dominios, plataforma) values
  ('00000000-0000-0000-0000-00000000000a', 'loja-a', 'Loja A', '{loja-a.com.br}', 'shopify'),
  ('00000000-0000-0000-0000-00000000000b', 'loja-b', 'Loja B', '{loja-b.com.br}', 'outra');

insert into public.lojas_shopify (loja_id, shop, token_cifrado, escopos) values
  ('00000000-0000-0000-0000-00000000000a', 'loja-a.myshopify.com', 'v1:iv-a:cifrado-a', '{read_products,read_orders}'),
  ('00000000-0000-0000-0000-00000000000b', 'loja-b.myshopify.com', 'v1:iv-b:cifrado-b', '{read_products,read_orders}');

insert into public.usuarios_loja (user_id, loja_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b');

insert into public.admins_tone (user_id) values ('00000000-0000-0000-0000-0000000000ad');

insert into public.marcas (id, nome) values
  ('00000000-0000-0000-0000-0000000001a0', 'Marca A'),
  ('00000000-0000-0000-0000-0000000001b0', 'Marca B'),
  ('00000000-0000-0000-0000-0000000001c0', 'Marca da Biblioteca');

-- Linhas: uma de cada Loja e uma da Biblioteca de âncoras (sem Loja).
insert into public.linhas (id, marca_id, nome, loja_id) values
  ('00000000-0000-0000-0000-0000000002a0', '00000000-0000-0000-0000-0000000001a0', 'Base A', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000002b0', '00000000-0000-0000-0000-0000000001b0', 'Base B', '00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-0000000002c0', '00000000-0000-0000-0000-0000000001c0', 'Base Âncora', null);

insert into public.tons (id, linha_id, codigo, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, subtom, profundidade) values
  ('00000000-0000-0000-0000-0000000003a0', '00000000-0000-0000-0000-0000000002a0', '230', 62, 12, 22, '#b08a6e', 'swatch', 0.7, 'quente', 0.4),
  ('00000000-0000-0000-0000-0000000003a1', '00000000-0000-0000-0000-0000000002a0', '240', 58, 13, 23, '#a47f63', 'swatch', 0.7, 'quente', 0.5),
  ('00000000-0000-0000-0000-0000000003b0', '00000000-0000-0000-0000-0000000002b0', '10N', 70, 8, 18, '#c4a58c', 'swatch', 0.6, 'neutro', 0.2),
  ('00000000-0000-0000-0000-0000000003c0', '00000000-0000-0000-0000-0000000002c0', '220', 63, 11, 21, '#b38d71', 'swatch', 0.8, 'quente', 0.4);

insert into public.produtos_loja (id, loja_id, externo_id, handle, linha_id) values
  ('00000000-0000-0000-0000-0000000004a0', '00000000-0000-0000-0000-00000000000a', 'p-a', 'base-a', '00000000-0000-0000-0000-0000000002a0'),
  ('00000000-0000-0000-0000-0000000004b0', '00000000-0000-0000-0000-00000000000b', 'p-b', 'base-b', '00000000-0000-0000-0000-0000000002b0');

insert into public.variantes_loja (id, loja_id, externo_id, sku, produto_id, tom_id) values
  ('00000000-0000-0000-0000-0000000005a0', '00000000-0000-0000-0000-00000000000a', 'v-a-230', 'A-230', '00000000-0000-0000-0000-0000000004a0', '00000000-0000-0000-0000-0000000003a0'),
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-00000000000a', 'v-a-240', 'A-240', '00000000-0000-0000-0000-0000000004a0', '00000000-0000-0000-0000-0000000003a1'),
  ('00000000-0000-0000-0000-0000000005b0', '00000000-0000-0000-0000-00000000000b', 'v-b-10n', 'B-10N', '00000000-0000-0000-0000-0000000004b0', '00000000-0000-0000-0000-0000000003b0');

insert into public.visitantes (loja_id, id, grupo, cliente_externo_id) values
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'tone', 'cliente-a-1'),
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-2', 'controle', null),
  ('00000000-0000-0000-0000-00000000000b', 'visitante-b-1', 'tone', 'cliente-b-1');

insert into public.perfis (loja_id, visitante_id, consentido_em, ancora_tom_id, quiz) values
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', now(), '00000000-0000-0000-0000-0000000003c0', null),
  ('00000000-0000-0000-0000-00000000000b', 'visitante-b-1', now(), null, '{"sol": "bronzeia", "veias": "verdes"}');

insert into public.recomendacoes (id, loja_id, visitante_id, linha_id, entrada, ancora_tom_id, tom_id, alternativas, confianca, cobrada) values
  ('00000000-0000-0000-0000-0000000006a0', '00000000-0000-0000-0000-00000000000a', 'visitante-a-1', '00000000-0000-0000-0000-0000000002a0', 'ancora',
   '00000000-0000-0000-0000-0000000003c0', '00000000-0000-0000-0000-0000000003a0', '{00000000-0000-0000-0000-0000000003a1}', 'alta', true),
  ('00000000-0000-0000-0000-0000000006b0', '00000000-0000-0000-0000-00000000000b', 'visitante-b-1', '00000000-0000-0000-0000-0000000002b0', 'quiz',
   null, '00000000-0000-0000-0000-0000000003b0', '{}', 'baixa', true);

insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id, recomendacao_id) values
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'tone', 'botao_elegivel', '00000000-0000-0000-0000-0000000002a0', null),
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-2', 'controle', 'botao_elegivel', '00000000-0000-0000-0000-0000000002a0', null),
  ('00000000-0000-0000-0000-00000000000a', 'visitante-a-1', 'tone', 'recomendacao', '00000000-0000-0000-0000-0000000002a0', '00000000-0000-0000-0000-0000000006a0'),
  ('00000000-0000-0000-0000-00000000000b', 'visitante-b-1', 'tone', 'botao_elegivel', '00000000-0000-0000-0000-0000000002b0', null),
  ('00000000-0000-0000-0000-00000000000b', 'visitante-b-1', 'tone', 'recomendacao', '00000000-0000-0000-0000-0000000002b0', '00000000-0000-0000-0000-0000000006b0');

insert into public.pedidos (id, loja_id, externo_id, origem, visitante_id, cliente_externo_id, grupo, total, entregue_em) values
  ('00000000-0000-0000-0000-0000000007a0', '00000000-0000-0000-0000-00000000000a', '1001', 'shopify', 'visitante-a-1', 'cliente-a-1', 'tone', 199.90, now()),
  ('00000000-0000-0000-0000-0000000007b0', '00000000-0000-0000-0000-00000000000b', '5001', 'script', 'visitante-b-1', 'cliente-b-1', 'tone', 999.00, null);

insert into public.pedido_itens (id, loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id) values
  ('00000000-0000-0000-0000-0000000008a0', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a0', 'v-a-230',
   '00000000-0000-0000-0000-0000000005a0', 1, 129.90, '00000000-0000-0000-0000-0000000006a0'),
  ('00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a0', 'v-a-240',
   '00000000-0000-0000-0000-0000000005a1', 1, 70.00, null),
  ('00000000-0000-0000-0000-0000000008b0', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000007b0', 'v-b-10n',
   '00000000-0000-0000-0000-0000000005b0', 1, 899.00, '00000000-0000-0000-0000-0000000006b0'),
  ('00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000007b0', 'outro-produto',
   null, 1, 100.00, null);

insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao, resposta, respondido_em) values
  ('00000000-0000-0000-0000-0000000008a0', '00000000-0000-0000-0000-00000000000a', 1, now(), 'certo', now()),
  ('00000000-0000-0000-0000-0000000008b0', '00000000-0000-0000-0000-00000000000b', 1, now(), 'mais_claro', now());

insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem) values
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000008b0', 'mais_claro', current_date, 'api');

insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id) values
  ('00000000-0000-0000-0000-0000000003c0', '00000000-0000-0000-0000-0000000003a0', 1, 'acerto', '00000000-0000-0000-0000-0000000008a0');

insert into public.uso_mensal (loja_id, mes, recomendacoes_cobradas) values
  ('00000000-0000-0000-0000-00000000000a', date_trunc('month', now())::date, 1),
  ('00000000-0000-0000-0000-00000000000b', date_trunc('month', now())::date, 1);

insert into public.solicitacoes_de_dados (loja_id, externo_id, cliente_externo_id, dados) values
  ('00000000-0000-0000-0000-00000000000a', 'sol-a', 'cliente-a', '{"cliente": "cliente-a"}'),
  ('00000000-0000-0000-0000-00000000000b', 'sol-b', 'cliente-b', '{"cliente": "cliente-b"}');
