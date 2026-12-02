// Sorteio do Grupo de controle (RF-105, ADR 0006): o mesmo Visitante na mesma Loja cai sempre no
// mesmo grupo, no navegador e no servidor.
// FNV-1a adaptado de toneorg/widget@542cd9e:core/assign.ts.
import type { Grupo } from "./tipos.ts";

/** Fração padrão de Visitantes no Grupo de controle, em %. */
export const CONTROLE_PCT_PADRAO = 15;

/**
 * Teto da fração no Grupo de controle, em %: o mesmo do check de `lojas.controle_pct` no banco
 * (migration *_lojas_e_acesso.sql). Mais que isso tira a tone de metade das Visitantes.
 */
export const CONTROLE_PCT_MAX = 50;

/** Baldes do sorteio: 10 000 permite % com duas casas (ex.: 12,5%). */
const BALDES = 10_000;

/** FNV-1a de 32 bits sobre as unidades UTF-16 da string. Igual no navegador e no servidor. */
export function fnv1a(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Grupo do Visitante na Loja, com `controlePct` (0 a `CONTROLE_PCT_MAX`) dos Visitantes no Grupo de
 * controle. `lojaId` é o id (uuid) da Loja, igual no loader e na API.
 */
export function sortearGrupo(visitanteId: string, lojaId: string, controlePct = CONTROLE_PCT_PADRAO): Grupo {
  if (!(controlePct >= 0 && controlePct <= CONTROLE_PCT_MAX)) throw new Error("controle_pct_invalido");
  const balde = fnv1a(`${lojaId}:${visitanteId}`) % BALDES;
  return balde < Math.round((controlePct * BALDES) / 100) ? "controle" : "tone";
}
