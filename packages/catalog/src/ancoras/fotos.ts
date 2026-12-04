// pnpm ancoras:fotos — a capa da embalagem de cada Linha da Biblioteca de âncoras (G37).
//
// Para cada Linha, abre as páginas de produto de `fontes` (a loja da marca primeiro, na ordem do
// arquivo) e guarda a imagem que a própria página publica para compartilhamento (`og:image`): a capa
// que a marca escolheu para o produto. Uma página por Linha, pelo `fetchEducado` (robots.txt,
// intervalo por host, sem contornar recusa: 403, 429 ou robots fechado passam para a próxima fonte e,
// sem nenhuma, a Linha fica sem foto). Nunca a foto de uma variante, que em base costuma ser o tom
// na pele.
//
// Grava `data/ancoras/fotos/capas.json` (slug → url, página de origem e data). O Widget só mostra a
// foto de outra marca quando a Loja liga "fotos das âncoras" na Aparência; `pnpm ancoras:sql` leva a
// url para `linhas.imagem_url`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { json, lerSemente, PASTA_PADRAO } from "./pasta.ts";

export const ARQUIVO_CAPAS = "fotos/capas.json";

export interface CapaDaLinha {
  url: string;
  /** A página de produto de onde a capa veio. */
  pagina: string;
  coletadaEm: string;
}

export type Capas = Record<string, CapaDaLinha>;

const MAX_URL = 2000;

/** A `og:image` (ou `og:image:secure_url`) de uma página, em https, ou `null`. */
export function capaDaPagina(html: string, pagina: string): string | null {
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const valor = (propriedade: string) => {
    for (const meta of metas) {
      const prop = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(meta)?.[1]?.toLowerCase();
      if (prop !== propriedade) continue;
      const conteudo = /\bcontent\s*=\s*["']([^"']+)["']/i.exec(meta)?.[1]?.trim();
      if (conteudo) return conteudo.replace(/&amp;/g, "&");
    }
    return null;
  };
  const bruta = valor("og:image:secure_url") ?? valor("og:image");
  if (!bruta) return null;
  let url: URL;
  try {
    url = new URL(bruta, pagina);
  } catch {
    return null;
  }
  if (url.protocol === "http:") url.protocol = "https:";
  const texto = url.toString();
  return url.protocol === "https:" && texto.length <= MAX_URL && !/[\s"'<>]/.test(texto) ? texto : null;
}

export function lerCapas(pasta: string): Capas {
  const caminho = join(pasta, ARQUIVO_CAPAS);
  return existsSync(caminho) ? (JSON.parse(readFileSync(caminho, "utf8")) as Capas) : {};
}

/** Coleta as capas que faltam (ou todas, com `refazer`). Devolve as capas e o que ficou sem foto. */
export async function coletarCapas(
  pasta: string,
  buscar: Buscar,
  opcoes: { refazer?: boolean; agora?: () => Date } = {},
): Promise<{ capas: Capas; semFoto: string[] }> {
  const { linhas } = lerSemente(pasta);
  const capas: Capas = opcoes.refazer ? {} : lerCapas(pasta);
  const semFoto: string[] = [];
  for (const linha of linhas) {
    if (capas[linha.slug]) continue;
    let achou = false;
    for (const fonte of linha.fontes ?? []) {
      try {
        const res = await buscar(fonte.url, { headers: { accept: "text/html" } });
        if (!res.ok) continue;
        const url = capaDaPagina(await res.text(), fonte.url);
        if (!url) continue;
        capas[linha.slug] = { url, pagina: fonte.url, coletadaEm: (opcoes.agora?.() ?? new Date()).toISOString() };
        achou = true;
        break;
      } catch {
        // recusa (robots, 403, 429), prazo ou rede: tenta a próxima fonte
      }
    }
    if (!achou) semFoto.push(linha.slug);
  }
  return { capas, semFoto };
}

async function principal(): Promise<void> {
  const refazer = process.argv.includes("--refazer");
  const { capas, semFoto } = await coletarCapas(PASTA_PADRAO, fetchEducado(), { refazer });
  mkdirSync(join(PASTA_PADRAO, "fotos"), { recursive: true });
  const ordenadas = Object.fromEntries(Object.entries(capas).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(PASTA_PADRAO, ARQUIVO_CAPAS), json(ordenadas));
  console.error(`${Object.keys(capas).length} Linhas com capa; sem foto: ${semFoto.join(", ") || "nenhuma"}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await principal();
