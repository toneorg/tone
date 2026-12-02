// Sorteio do Grupo de controle (RF-105, ADR 0006): o mesmo Visitante na mesma Loja cai sempre no
// mesmo grupo, no navegador e no servidor.
// FNV-1a adaptado de toneorg/widget@542cd9e:core/assign.ts.

export type Grupo = "tone" | "controle";

/** Fração padrão de Visitantes no Grupo de controle, em %. */
export const CONTROLE_PCT_PADRAO = 15;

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

/** Grupo do Visitante na Loja, com `controlePct` (0 a 100) dos Visitantes no Grupo de controle. */
export function sortearGrupo(visitanteId: string, lojaId: string, controlePct = CONTROLE_PCT_PADRAO): Grupo {
  if (!(controlePct >= 0 && controlePct <= 100)) throw new Error(`controlePct fora de 0–100: ${controlePct}`);
  const balde = fnv1a(`${lojaId}:${visitanteId}`) % BALDES;
  return balde < Math.round((controlePct * BALDES) / 100) ? "controle" : "tone";
}
