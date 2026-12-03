-- Token de API da Loja (issue #26): só a API (dona das tabelas / service role) lê os hashes; o
-- painel (Lojista e Admin tone) e `anon` não alcançam private.tokens_api.

begin;
\ir ajudantes.sql
\ir fixture.sql

insert into private.tokens_api (loja_id, nome, prefixo, hash) values
  ('00000000-0000-0000-0000-00000000000a', 'ERP', 'tone_sk_abcd', repeat('a', 64));

select testes.espera_erro($$
  insert into private.tokens_api (loja_id, nome, prefixo, hash) values
    ('00000000-0000-0000-0000-00000000000a', 'ERP', 'tone_sk_abcd', 'nao-e-hash')
$$, '23514', 'Só o SHA-256 em hex entra (nunca o token)');

set local role authenticated;
select testes.entrar_como('00000000-0000-0000-0000-0000000000ad');
select testes.espera_erro($$ select * from private.tokens_api $$, '42501', 'Admin tone não lê tokens pelo painel');
select testes.entrar_como('00000000-0000-0000-0000-0000000000a1');
select testes.espera_erro($$ select * from private.tokens_api $$, '42501', 'Lojista não lê tokens');
select testes.espera_erro($$
  insert into private.tokens_api (loja_id, nome, prefixo, hash) values
    ('00000000-0000-0000-0000-00000000000a', 'x', 'tone_sk_wxyz', repeat('b', 64))
$$, '42501', 'Lojista não cria token');
reset role;

set local role anon;
select testes.espera_erro($$ select * from private.tokens_api $$, '42501', 'anon não lê tokens');
reset role;

set local role service_role;
select testes.afirma((select count(*) from private.tokens_api) = 1, 'service role lê os tokens');
reset role;

rollback;
