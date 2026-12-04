// Critérios do #11 numa Linha de teste: a Vult Iconic Matte da Época (20 Tons, fixture da busca VTEX).
// Os swatches de 110F e 330Q são os da Época; os outros são sintéticos, com L* caindo com o número.
import { describe, expect, it } from "vitest";
import { prepararLinha } from "../src/curadoria.ts";
import { vtexBusca } from "../src/fontes/vtex.ts";
import { montarLinhas } from "../src/linhas.ts";
import type { LinhaPublicada } from "../src/tipos.ts";
import { fetchFalso, fixtureJson, json } from "./ajuda.ts";
import { respostaDeImagem, swatchDoDisco, swatchPng } from "./ajuda-cor.ts";

async function vultIconic(): Promise<LinhaPublicada> {
  const { buscar } = fetchFalso(() => json(fixtureJson("vtex-epoca-vult.json")));
  const { produtos } = await vtexBusca("https://www.epocacosmeticos.com.br", { buscar }).ler();
  const linha = montarLinhas(produtos, "vtex").linhas[0];
  if (!linha) throw new Error("fixture sem Linha");
  return linha;
}

/** L* sintético pelo número do código: 110 → 84, 330 → 31,2 (perto do que os swatches reais dão). */
const lDoCodigo = (codigo: string) => 84 - (Number.parseInt(codigo, 10) - 110) * 0.24;

/** Serve o swatch de cada Tom pelo EAN na URL da imagem "_Imagem-2"; `trocar` inverte dois Tons. */
async function imagensDaLinha(linha: LinhaPublicada, trocar: [string, string] | null = null) {
  const porEan = new Map<string, Uint8Array>();
  for (const tom of linha.tons) {
    const real = { "110F": "epoca-vult-iconic-110F.jpg", "330Q": "epoca-vult-iconic-330Q.jpg" }[tom.codigo];
    const bytes = real ? swatchDoDisco(real) : await swatchPng({ l: lDoCodigo(tom.codigo), a: 8, b: 18 });
    if (tom.ean) porEan.set(tom.ean, bytes);
  }
  if (trocar) {
    const [x, y] = trocar.map((c) => linha.tons.find((t) => t.codigo === c)!.ean!);
    const [bx, by] = [porEan.get(x!)!, porEan.get(y!)!];
    porEan.set(x!, by).set(y!, bx);
  }
  return fetchFalso((url) => {
    const ean = /\/(\d{13})_Imagem-2_/.exec(url)?.[1];
    const bytes = ean ? porEan.get(ean) : undefined;
    return bytes ? respostaDeImagem(bytes) : undefined;
  });
}

describe("prepararLinha", () => {
  it("sem cor: Profundidade e Subtom pelo código, sem baixar nada", async () => {
    const linha = await vultIconic();
    const preparada = await prepararLinha(linha);
    const tom = (c: string) => preparada.tons.find((t) => t.codigo === c);
    expect(tom("110F")).toMatchObject({ profundidade: 0, subtom: "frio", cor: null, suspeitas: [] });
    expect(tom("330Q")).toMatchObject({ profundidade: 1, subtom: "quente", cor: null, suspeitas: [] });
    expect(tom("225N")?.subtom).toBe("neutro");
    expect(preparada.tons).toHaveLength(20);
  });

  it("Linha de teste com L* monotônico: cada Tom com origem e confiança, nenhum fora da ordem", async () => {
    const linha = await vultIconic();
    const { buscar, chamadas } = await imagensDaLinha(linha);
    const preparada = await prepararLinha(linha, { cor: { buscar } });

    const comCor = preparada.tons.filter((t) => t.cor !== null);
    // 325F não tem imagem "_Imagem-2" na Época: as outras não respondem, e o Tom fica sem cor.
    expect(comCor).toHaveLength(19);
    expect(preparada.tons.find((t) => t.codigo === "325F")?.suspeitas).toEqual(["sem_cor"]);
    for (const { cor } of comCor) {
      expect(cor?.origem).toBe("swatch");
      expect(cor?.confianca).toBeGreaterThanOrEqual(0.6);
      expect(cor?.swatchUrl).toMatch(/_Imagem-2_/);
    }
    expect(preparada.tons.some((t) => t.suspeitas.includes("l_fora_da_ordem"))).toBe(false);

    // L* cai com a Profundidade (dentro da tolerância de 3).
    const ordem = [...comCor].sort((x, y) => (x.profundidade ?? 0) - (y.profundidade ?? 0));
    for (let i = 1; i < ordem.length; i++) {
      expect(ordem[i]!.cor!.lab.l).toBeLessThanOrEqual(ordem[i - 1]!.cor!.lab.l + 3);
    }
    // Uma imagem por Tom: o swatch da Época encerra a busca.
    expect(chamadas.filter((c) => c.url.includes("_Imagem-2_"))).toHaveLength(19);
  });

  it("marca como suspeitos os Tons com L* fora da ordem", async () => {
    const linha = await vultIconic();
    const { buscar } = await imagensDaLinha(linha, ["110F", "330Q"]);
    const preparada = await prepararLinha(linha, { cor: { buscar } });
    const suspeitos = preparada.tons.filter((t) => t.suspeitas.includes("l_fora_da_ordem")).map((t) => t.codigo);
    expect(suspeitos.sort()).toEqual(["110F", "330Q"]);
  });

  it("usa a cor do catálogo quando a loja publica hex", async () => {
    const linha = await vultIconic();
    const comHex: LinhaPublicada = { ...linha, tons: linha.tons.map((t) => ({ ...t, hexPublicado: "#c8a07f" })) };
    const { buscar, chamadas } = fetchFalso(() => undefined);
    const preparada = await prepararLinha(comHex, { cor: { buscar } });
    expect(chamadas).toHaveLength(0);
    expect(preparada.tons.every((t) => t.cor?.origem === "catalogo" && t.cor.confianca === 0.8)).toBe(true);
  });

  it("aponta Tom sem Profundidade quando o código não diz", async () => {
    const linha = await vultIconic();
    const semNumero: LinhaPublicada = {
      ...linha,
      tons: [{ ...linha.tons[0]!, codigo: "Bege" }, ...linha.tons.slice(1)],
    };
    const preparada = await prepararLinha(semNumero);
    expect(preparada.tons[0]).toMatchObject({ profundidade: null, suspeitas: ["sem_profundidade"] });
  });

  it("aponta Tons de código repetido, que o banco não aceita na mesma Linha", async () => {
    const linha = await vultIconic();
    const [a, b, ...resto] = linha.tons;
    const repetida: LinhaPublicada = { ...linha, tons: [a!, { ...b!, codigo: a!.codigo }, ...resto] };
    const preparada = await prepararLinha(repetida);
    expect(preparada.tons.filter((t) => t.suspeitas.includes("codigo_repetido"))).toHaveLength(2);
    expect((await prepararLinha(linha)).tons.some((t) => t.suspeitas.includes("codigo_repetido"))).toBe(false);
  });
});
