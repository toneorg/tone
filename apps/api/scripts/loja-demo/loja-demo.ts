// Registra no banco de produção a Loja `demo`, a loja de beleza fictícia de heytone.app/demo (issue #34),
// de um jeito que dá para repetir: rodar de novo não muda nada. Grava a Loja (domínios do site, Grupo de
// controle 0%, ativa), as três Linhas da marca fictícia (`catalogo.ts`), produto → Linha e Variante → Tom.
// A Loja é separada das outras, então nada do que acontece na demonstração entra na conta de uma Loja
// de verdade (docs/decisoes.md, "Infra no ar").
//
//   pnpm loja-demo              # grava (pelo `flyctl`, por dentro da máquina do app `tone-api`)
//   pnpm loja-demo --catalogo   # só imprime o catálogo que a página do site usa, sem tocar no banco
//
// Precisa do `flyctl` logado com acesso ao app `tone-api` (variáveis FLYCTL, FLY_APP) e da Biblioteca de
// âncoras já carregada (`pnpm loja-dev` carrega).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { executarNoFly } from "../loja-dev/fly.ts";
import { type LinhaDaAncora, sqlDaLojaDev } from "../loja-dev/sql.ts";
import { LOJA_DEMO, produtosDaDemo } from "./catalogo.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..", "..");

const lerAncora = (slug: string): LinhaDaAncora =>
  JSON.parse(readFileSync(join(RAIZ, "data", "ancoras", `${slug}.json`), "utf8")) as LinhaDaAncora;

const produtos = produtosDaDemo(lerAncora);

if (process.argv.includes("--catalogo")) {
  const catalogo = produtos.map((p) => ({
    id: p.externoId,
    handle: p.handle,
    titulo: p.titulo,
    tons: p.variantes.map((v) => ({ variante: v.externoId, codigo: v.codigo })),
  }));
  console.log(JSON.stringify(catalogo, null, 2));
} else {
  const r = await executarNoFly(sqlDaLojaDev({ loja: LOJA_DEMO, produtos, bibliotecaAtiva: [] }));
  console.log(r.gravadas === 0 ? "= banco já estava em dia" : `+ banco: ${r.gravadas} linhas gravadas`);
  console.table(r.resultado);
}
