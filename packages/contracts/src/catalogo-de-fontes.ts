// Consulta ao catálogo do Google Fonts (`fontes-google.ts`, gerado). Usado pela API (validação da
// Aparência e proxy das fontes) e pelo painel (escolha da fonte); o loader e o Widget não importam.
import { type CategoriaDaFonte, FONTES_GOOGLE } from "./fontes-google.ts";

export { type CategoriaDaFonte, FONTES_GOOGLE, type FonteGoogle } from "./fontes-google.ts";

export type FonteDoCatalogo = { familia: string; categoria: CategoriaDaFonte; pesos: number[] };

const POR_FAMILIA = new Map(FONTES_GOOGLE.map((f) => [f[0], f] as const));

/** A família do catálogo com esse nome exato, ou `null`. */
export function buscarFonteGoogle(familia: string): FonteDoCatalogo | null {
  const f = POR_FAMILIA.get(familia);
  return f ? { familia: f[0], categoria: f[1], pesos: f[2].split(",").map(Number) } : null;
}

/** Pesos que o Botão e o Widget usam: 400 no texto, 600 nos botões, 700 nos títulos. */
const PESOS_USADOS = [400, 600, 700] as const;

/**
 * Pesos a carregar de uma família: os usados que ela tem e, para cada um que falta, o mais perto que
 * ela tem (uma família só com 300 carrega o 300). Sem repetidos, em ordem.
 */
export function pesosParaCarregar(pesos: readonly number[]): number[] {
  if (pesos.length === 0) return [];
  const escolhidos = PESOS_USADOS.map((alvo) =>
    pesos.reduce((melhor, p) => (Math.abs(p - alvo) < Math.abs(melhor - alvo) ? p : melhor)),
  );
  return [...new Set(escolhidos)].sort((a, b) => a - b);
}
