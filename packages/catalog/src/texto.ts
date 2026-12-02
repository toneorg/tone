// Leituras de texto usadas por mais de um módulo.

/** Minúsculas, sem acento: "Base Líquida" e "base liquida" comparam iguais. */
export const semAcento = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const SEPARADOR = /[\s\-–—|,]/;
const SEPARADOR_NO_FIM = /[\s\-–—|,]+$/;

/**
 * O começo comum de vários títulos, cortado numa fronteira de palavra e sem separador pendurado:
 * "Base Dailus D1", "Base Dailus D10" → "Base Dailus" (e não "Base Dailus D1"). Com um título só,
 * o próprio título.
 */
export function comecoComum(titulos: string[]): string {
  let prefixo = titulos[0] ?? "";
  for (const t of titulos.slice(1)) while (!t.startsWith(prefixo)) prefixo = prefixo.slice(0, -1);
  const naFronteira = titulos.every((t) => t.length === prefixo.length || SEPARADOR.test(t[prefixo.length] ?? ""));
  if (titulos.length > 1 && !naFronteira) prefixo = prefixo.replace(/[^\s\-–—|,]*$/, "");
  return prefixo.replace(SEPARADOR_NO_FIM, "").trim();
}

export const semSeparadorNoFim = (s: string): string => s.replace(SEPARADOR_NO_FIM, "");
