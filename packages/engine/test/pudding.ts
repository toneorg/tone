// Linhas de teste a partir de `fixtures/pudding-shades.csv`.
//
// Fonte: The Pudding, "The Naked Truth" (2021), arquivo `foundation-names/allShades.csv` de
// https://github.com/the-pudding/data (commit b82e60f, licença MIT). Hex tirado do swatch publicado
// na Ulta, não medido. Recorte: Maybelline Fit Me Matte + Poreless, L'Oréal Infallible Fresh Wear 24HR
// e Revlon ColorStay Light Cover, só as colunas brand, product, name, specific e hex.
// O `makeup-shades/shades.csv` do mesmo repositório não tem o código do Tom, por isso não serve aqui.
import { readFileSync } from "node:fs";
import { hexParaLab, type Linha, type Subtom, type Tom } from "../src/index.ts";

type Linhas = "fitMe" | "infallible" | "colorStayLight";

const PRODUTOS: Record<Linhas, { produto: string; nome: string }> = {
  fitMe: { produto: "Fit Me Matte + Poreless Liquid Foundation", nome: "Fit Me Matte" },
  infallible: { produto: "Infallible Fresh Wear 24HR Foundation", nome: "Infallible Fresh Wear" },
  colorStayLight: { produto: "ColorStay Light Cover Liquid Foundation", nome: "ColorStay Light Cover" },
};

/** A fonte não tem Subtom nem confiança: o teste dá os mesmos a todos, salvo quando quer outro. */
const CONFIANCA_DO_SWATCH = 0.6;

const linhasDoCsv = readFileSync(new URL("./fixtures/pudding-shades.csv", import.meta.url), "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((linha) => {
    const [, produto, nome, codigo, hex] = linha.split(",");
    return { produto: produto!, nome: nome!, codigo: codigo === "NA" ? nome! : codigo!, hex: hex! };
  });

export function linhaPudding(chave: Linhas, subtom: (codigo: string) => Subtom = () => "neutro"): Linha {
  const { produto, nome } = PRODUTOS[chave];
  const linhas = linhasDoCsv.filter((l) => l.produto === produto);
  const porClareza = [...linhas].sort((x, y) => hexParaLab(y.hex).l - hexParaLab(x.hex).l);
  const tons: Tom[] = linhas.map((l) => ({
    id: `${chave}:${l.codigo}`,
    codigo: l.codigo,
    nome: l.nome,
    profundidade: porClareza.indexOf(l) / (linhas.length - 1),
    subtom: subtom(l.codigo),
    cor: { lab: hexParaLab(l.hex), origem: "swatch", confianca: CONFIANCA_DO_SWATCH },
  }));
  return { id: chave, nome, tons };
}

export function tomDe(linha: Linha, codigo: string): Tom {
  const tom = linha.tons.find((t) => t.codigo === codigo);
  if (!tom) throw new Error(`Tom ${codigo} não está na ${linha.nome}`);
  return tom;
}
