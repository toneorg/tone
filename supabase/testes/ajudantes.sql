-- Ajudantes dos testes de banco. Incluído (`\ir`) dentro da transação de cada teste, que termina em
-- rollback: nada disto fica no banco.

create schema testes;
grant usage on schema testes to anon, authenticated, service_role;

-- Falha o teste com a descrição quando a condição não vale.
create function testes.afirma(condicao boolean, descricao text)
returns void
language plpgsql
as $$
begin
  if condicao is not true then
    raise exception 'FALHOU: %', descricao;
  end if;
end;
$$;

-- Roda o comando e exige que ele falhe com o SQLSTATE dado (ex.: 42501 RLS/privilégio,
-- 23514 check, 23503 chave estrangeira, 23505 unicidade).
create function testes.espera_erro(comando text, estado text, descricao text)
returns void
language plpgsql
as $$
begin
  execute comando;
  raise exception 'FALHOU: % (o comando passou, esperava erro %)', descricao, estado;
exception
  when others then
    if sqlstate = 'P0001' and sqlerrm like 'FALHOU:%' then
      raise;
    elsif sqlstate <> estado then
      raise exception 'FALHOU: % (erro % "%", esperava %)', descricao, sqlstate, sqlerrm, estado;
    end if;
end;
$$;

-- Quantas linhas um UPDATE/DELETE alcançou (o RLS esconde as de outra Loja sem dar erro).
create function testes.linhas_afetadas(comando text)
returns bigint
language plpgsql
as $$
declare
  n bigint;
begin
  execute comando;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Troca a identidade da sessão como a API faz nas consultas do painel.
create function testes.entrar_como(usuario uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario, 'role', 'authenticated')::text, true);
$$;

grant execute on all functions in schema testes to anon, authenticated, service_role;
