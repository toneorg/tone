// Cria um token de API da Loja (issue #26) e imprime o token uma vez; o banco guarda só o hash.
// Até a ferramenta do Admin tone (#31) ter a tela, o Admin tone roda isto com a DATABASE_URL de
// produção e entrega o token à Loja por canal seguro.
//
//   pnpm --filter @tone/api token-api -- --loja minha-loja --nome ERP
// Revogar: `update private.tokens_api set revogado_em = now() where prefixo = 'tone_sk_xxxx'`.
import { parseArgs } from "node:util";
import { conectar } from "../src/banco.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";

const { values } = parseArgs({ options: { loja: { type: "string" }, nome: { type: "string" } } });
if (!values.loja || !values.nome) {
  console.error("uso: token-api --loja <slug> --nome <para que serve>");
  process.exit(2);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não definida");
  process.exit(2);
}
const sql = conectar(url, { max: 1 });
try {
  const token = await repositorioAcesso(sql).criarToken(values.loja, values.nome);
  if (!token) {
    console.error(`Loja ${values.loja} não encontrada`);
    process.exitCode = 1;
  } else {
    console.log(token);
  }
} finally {
  await sql.end();
}
