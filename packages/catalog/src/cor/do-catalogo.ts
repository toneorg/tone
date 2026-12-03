// A Cor de referência que a própria loja publica no catálogo (campo hex de SKU VTEX), sem baixar
// imagem: serve a quem não pode decodificar imagens (a API, que não leva o sharp).
import { hexParaLab, type Lab } from "@tone/engine";

/** Confiança dada a uma cor que a própria loja publica: é tirada de imagem também, mas por ela. */
export const CONFIANCA_CATALOGO = 0.8;

export interface CorDoCatalogo {
  hex: string;
  lab: Lab;
  confianca: number;
}

/** A cor de um hex publicado (`#rrggbb`, qualquer caixa), ou nula se ele não tem essa forma. */
export function corDoCatalogo(hexPublicado: string | null): CorDoCatalogo | null {
  const hex = hexPublicado?.trim().toLowerCase() ?? "";
  if (!/^#[0-9a-f]{6}$/.test(hex)) return null;
  return { hex, lab: hexParaLab(hex), confianca: CONFIANCA_CATALOGO };
}
