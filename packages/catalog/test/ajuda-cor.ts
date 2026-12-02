// Ajuda dos testes de cor: imagens sintéticas (em pixels ou PNG) e os swatches de verdade do disco.
import { readFileSync } from "node:fs";
import { type Lab, labParaRgb, type Rgb } from "@tone/engine";
import sharp from "sharp";
import type { Caixa, Pixels } from "../src/cor/swatch.ts";
import { caminhoFixture } from "./ajuda.ts";

export interface Pintura {
  caixa: Caixa;
  /** Cor fixa ou por posição dentro da caixa. */
  cor: Rgb | ((x: number, y: number) => Rgb);
}

/** Uma imagem RGBA com fundo de uma cor e retângulos pintados por cima, na ordem. */
export function imagem(largura: number, altura: number, fundo: Rgb, pinturas: Pintura[] = []): Pixels {
  const dados = new Uint8Array(largura * altura * 4);
  const pintar = (x: number, y: number, { r, g, b }: Rgb) => {
    const o = (y * largura + x) * 4;
    dados.set([Math.round(r), Math.round(g), Math.round(b), 255], o);
  };
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) pintar(x, y, fundo);
  for (const { caixa, cor } of pinturas) {
    for (let y = caixa.y; y < caixa.y + caixa.altura; y++) {
      for (let x = caixa.x; x < caixa.x + caixa.largura; x++) {
        pintar(x, y, typeof cor === "function" ? cor(x - caixa.x, y - caixa.y) : cor);
      }
    }
  }
  return { dados, largura, altura };
}

export const BRANCO: Rgb = { r: 255, g: 255, b: 255 };

/** Um swatch sintético em PNG: a cor num retângulo no meio de um fundo branco, como na Época. */
export async function swatchPng(lab: Lab): Promise<Uint8Array> {
  const { r, g, b } = labParaRgb(lab);
  const retangulo = await sharp({
    create: {
      width: 80,
      height: 40,
      channels: 3,
      background: { r: Math.round(r), g: Math.round(g), b: Math.round(b) },
    },
  })
    .png()
    .toBuffer();
  const png = await sharp({ create: { width: 120, height: 120, channels: 3, background: BRANCO } })
    .composite([{ input: retangulo, top: 40, left: 20 }])
    .png()
    .toBuffer();
  return new Uint8Array(png);
}

/** Swatches de verdade, pequenos, em test/fixtures/swatches (Época e Vizzela). */
export const swatchDoDisco = (nome: string): Uint8Array =>
  new Uint8Array(readFileSync(caminhoFixture(`swatches/${nome}`)));

/** Uma resposta de imagem para o `fetch` falso. */
export const respostaDeImagem = (bytes: Uint8Array): Response =>
  new Response(bytes, { headers: { "content-type": "image/png" } });
