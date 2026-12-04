// pnpm --filter @tone/catalog run import <url> [opções]
// Lê o catálogo e escreve o JSON das Linhas para revisão (na saída padrão ou em --saida).
// O resumo vai para a saída de erro, para não sujar o JSON.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { type ImportacaoParaCuradoria, type LinhaParaCuradoria, prepararImportacao } from "./curadoria.ts";
import { fetchEducado } from "./http/educado.ts";
import { ehDominioAdmin, importar, type PedidoDeImportacao } from "./importar.ts";
import type { Importacao, LinhaPublicada, Plataforma } from "./tipos.ts";

export const USO = `Uso: pnpm --filter @tone/catalog run import <url> [opções]

  <url>  loja (https://www.vizzela.com.br), produto (…/products/base-cover-up, …/base-x/p) ou feed XML

Opções:
  --linha <regex>        só produtos com título que casa (sem ela: tudo que parece base)
  --por-produto          cada Tom é um produto; os que casam com --linha (obrigatória) viram uma Linha
  --codigo <regex>       com --por-produto: o primeiro grupo é o código do Tom no título
  --nome <nome>          com --por-produto: nome da Linha
  --busca <texto>        VTEX: busca livre ("base vult")
  --categoria </1/4/>    VTEX: categoria da loja
  --plataforma <p>       shopify | vtex | feed (sem ela, descobre pela URL)
  --token <token>        Shopify Admin API (ou SHOPIFY_ADMIN_TOKEN); só com URL .myshopify.com
  --cor                  Profundidade e Subtom pelo código e Cor de referência pelas imagens (baixa imagens)
  --saida <arquivo>      grava o JSON no arquivo em vez da saída padrão`;

const PLATAFORMAS: Plataforma[] = ["shopify", "vtex", "feed"];

/** Uma expressão inválida falha aqui, antes de baixar o catálogo inteiro. */
function validarRegex(opcao: string, fonte: string | undefined): void {
  if (fonte === undefined) return;
  try {
    new RegExp(fonte, "i");
  } catch (erro) {
    throw new Error(`${opcao}: expressão inválida (${(erro as Error).message})`);
  }
}

export type PedidoDaLinhaDeComando = PedidoDeImportacao & { saida?: string; cor?: boolean };

export function lerArgumentos(argv: string[], env: NodeJS.ProcessEnv = {}): PedidoDaLinhaDeComando {
  const { values, positionals } = parseArgs({
    args: argv.filter((a) => a !== "--"),
    allowPositionals: true,
    options: {
      linha: { type: "string" },
      "por-produto": { type: "boolean" },
      codigo: { type: "string" },
      nome: { type: "string" },
      busca: { type: "string" },
      categoria: { type: "string" },
      plataforma: { type: "string" },
      token: { type: "string" },
      saida: { type: "string" },
      cor: { type: "boolean" },
    },
  });
  const [url, ...sobra] = positionals;
  if (!url || sobra.length > 0) throw new Error("informe uma URL (e só uma)");
  const plataforma = values.plataforma as Plataforma | undefined;
  if (plataforma && !PLATAFORMAS.includes(plataforma)) throw new Error(`--plataforma: use ${PLATAFORMAS.join(", ")}`);
  if ((values.codigo || values.nome) && !values["por-produto"])
    throw new Error("--codigo e --nome valem com --por-produto");
  if (values["por-produto"] && !values.linha) throw new Error("--por-produto precisa de --linha");
  validarRegex("--linha", values.linha);
  validarRegex("--codigo", values.codigo);
  const endereco = /^https?:\/\//.test(url) ? url : `https://${url}`;
  // O token do ambiente só vale para a Admin API da própria Loja (importar.ts confere de novo).
  const doAmbiente = ehDominioAdmin(new URL(endereco)) ? env.SHOPIFY_ADMIN_TOKEN : undefined;
  return {
    url: endereco,
    titulo: values.linha,
    tonsPorProduto: values["por-produto"],
    codigo: values.codigo,
    nome: values.nome,
    busca: values.busca,
    categoria: values.categoria,
    plataforma,
    token: values.token ?? doAmbiente,
    saida: values.saida,
    cor: values.cor,
  };
}

const conta = <T>(itens: T[], f: (t: T) => boolean): number => itens.filter(f).length;

const partesDaImportacao = (l: LinhaPublicada): string[] => [
  `${conta(l.tons, (t) => t.imagens.length > 0)} com imagem`,
  `${conta(l.tons, (t) => t.ean !== null)} com EAN`,
  `${conta(l.tons, (t) => t.variantes.some((v) => v.disponivel))} disponíveis`,
];

const partesDaCuradoria = (l: LinhaParaCuradoria): string[] => [
  ...partesDaImportacao(l),
  `${conta(l.tons, (t) => t.cor !== null)} com cor`,
  `${conta(l.tons, (t) => t.suspeitas.length > 0)} suspeitos`,
];

/** Uma linha por Linha: quantos Tons, quantos com imagem, com EAN e disponíveis (e, com --cor, com cor e suspeitos). */
export function resumo(importacao: Importacao | ImportacaoParaCuradoria): string {
  const porLinha =
    "comCor" in importacao && importacao.comCor
      ? importacao.linhas.map((l) => [l, partesDaCuradoria(l)] as const)
      : importacao.linhas.map((l) => [l, partesDaImportacao(l)] as const);
  const linhas = porLinha.map(([l, partes]) => `  ${l.nome}: ${l.tons.length} Tons (${partes.join(", ")})`);
  const cabeca = `${importacao.plataforma} · ${importacao.produtosLidos} produtos lidos · ${importacao.linhas.length} Linhas`;
  const ignorados = importacao.ignorados.length ? [`  ignorados: ${importacao.ignorados.join(" | ")}`] : [];
  const avisos = importacao.avisos.map((a) => `  aviso: ${a}`);
  return [cabeca, ...linhas, ...ignorados, ...avisos].join("\n");
}

async function principal(): Promise<void> {
  let pedido: ReturnType<typeof lerArgumentos>;
  try {
    pedido = lerArgumentos(process.argv.slice(2), process.env);
  } catch (erro) {
    console.error(`${(erro as Error).message}\n\n${USO}`);
    process.exitCode = 2;
    return;
  }
  const buscar = fetchEducado();
  const importada = await importar({ ...pedido, buscar });
  // As imagens vêm pelo mesmo fetch educado da importação.
  const importacao = pedido.cor ? await prepararImportacao(importada, { cor: { buscar } }) : importada;
  const json = `${JSON.stringify(importacao, null, 2)}\n`;
  if (pedido.saida) writeFileSync(pedido.saida, json);
  else process.stdout.write(json);
  console.error(resumo(importacao));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro: unknown) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  });
}
