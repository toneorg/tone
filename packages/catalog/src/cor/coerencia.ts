// Alerta quando o L* da Cor de referência não acompanha a Profundidade da Linha (RF-903).
// Mais fundo = mais escuro: ao subir a Profundidade, o L* deve cair. Fica a maior sequência de Tons
// em que isso vale (com uma tolerância para o ruído da foto); os outros estão fora da ordem.

export interface TomParaConferir {
  codigo: string;
  profundidade: number;
  l: number;
}

/** Tolerância padrão, em L*: o erro esperado da cor por imagem é ΔE 3–6 (ADR 0004). */
export const TOLERANCIA_L = 3;

/**
 * Os códigos dos Tons com L* fora da ordem. Ordena os Tons pela Profundidade e acha a maior
 * sequência em que todo Tom mais fundo tem L* no máximo `tolerancia` acima de cada Tom mais claro
 * (Tons de mesma Profundidade não se comparam). Vazio quando a Linha é monotônica dentro da tolerância.
 */
export function foraDaOrdem(tons: TomParaConferir[], tolerancia = TOLERANCIA_L): Set<string> {
  const ordenados = [...tons].sort((x, y) => x.profundidade - y.profundidade);
  const cabe = (antes: TomParaConferir, depois: TomParaConferir) =>
    antes.profundidade === depois.profundidade || depois.l <= antes.l + tolerancia;
  const naSequencia = new Set(maiorSequencia(ordenados, cabe));
  return new Set(ordenados.filter((t) => !naSequencia.has(t)).map((t) => t.codigo));
}

/**
 * A maior subsequência de `itens` (já ordenados) em que cada item `cabe` depois de todos os
 * anteriores dela. Programação dinâmica pela maior sequência que termina em cada item; O(n³) no
 * pior caso, e uma Linha tem dezenas de Tons.
 */
function maiorSequencia<T>(itens: T[], cabe: (antes: T, depois: T) => boolean): T[] {
  const terminaEm: T[][] = [];
  let maior: T[] = [];
  for (const item of itens) {
    let melhor: T[] = [];
    for (const sequencia of terminaEm) {
      if (sequencia.length > melhor.length && sequencia.every((antes) => cabe(antes, item))) melhor = sequencia;
    }
    const sequencia = [...melhor, item];
    terminaEm.push(sequencia);
    if (sequencia.length > maior.length) maior = sequencia;
  }
  return maior;
}
