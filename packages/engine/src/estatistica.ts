// Estatística do Uplift (RF-802): tone vs Grupo de controle, com intervalo de confiança.
// Wilson e Newcombe adaptados de toneorg/widget@542cd9e:core/stats.ts.
import type { Amostra, Contagem, Intervalo, Proporcao, UpliftDeConversao } from "./tipos.ts";

/** z de um intervalo de 95%. */
const Z_95 = 1.96;

/** Intervalo de Wilson para uma proporção. Null quando o grupo está vazio. */
export function wilson(sucessos: number, n: number, z = Z_95): Proporcao | null {
  if (n <= 0) return null;
  const p = sucessos / n;
  const z2 = z * z;
  const denominador = 1 + z2 / n;
  const centro = (p + z2 / (2 * n)) / denominador;
  const meia = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denominador;
  return { sucessos, n, taxa: p, baixo: Math.max(0, centro - meia), alto: Math.min(1, centro + meia) };
}

/** Intervalo de Newcombe (método 10, a partir de dois Wilson) para a diferença a − b. */
export function intervaloDaDiferenca(a: Proporcao | null, b: Proporcao | null): Intervalo | null {
  if (!a || !b) return null;
  const diferenca = a.taxa - b.taxa;
  return {
    diferenca,
    baixo: diferenca - Math.sqrt((a.taxa - a.baixo) ** 2 + (b.alto - b.taxa) ** 2),
    alto: diferenca + Math.sqrt((a.alto - a.taxa) ** 2 + (b.taxa - b.baixo) ** 2),
  };
}

/** Uplift de uma conversão: diferença tone − controle com IC de 95%. Null se um grupo está vazio. */
export function upliftDeConversao(tone: Contagem, controle: Contagem): UpliftDeConversao | null {
  const t = wilson(tone.sucessos, tone.n);
  const c = wilson(controle.sucessos, controle.n);
  const intervalo = intervaloDaDiferenca(t, c);
  if (!t || !c || !intervalo) return null;
  return { ...intervalo, tone: t, controle: c, relativo: c.taxa > 0 ? (t.taxa - c.taxa) / c.taxa : null };
}

/**
 * Uplift de uma média (ex.: receita por Visitante): diferença tone − controle com IC de 95% pela
 * aproximação normal de Welch. Null quando um grupo tem menos de 2 Visitantes.
 */
export function upliftDeMedia(tone: Amostra, controle: Amostra, z = Z_95): Intervalo | null {
  if (tone.n < 2 || controle.n < 2) return null;
  const diferenca = tone.media - controle.media;
  const erro = Math.sqrt(tone.variancia / tone.n + controle.variancia / controle.n);
  return { diferenca, baixo: diferenca - z * erro, alto: diferenca + z * erro };
}

/** z de um poder de 80%. */
const Z_PODER_80 = 0.8416;

/**
 * Visitantes por grupo para detectar, com 95% de confiança e 80% de poder, um Uplift relativo de
 * `efeitoRelativo` sobre a conversão `taxaBase` do Grupo de controle (aproximação normal para duas
 * proporções). É o "tamanho necessário" do aviso de amostra insuficiente no painel. Null sem taxa
 * base utilizável (0, ou alta demais para somar o efeito): sem conversão no controle não há como estimar.
 */
export function visitantesNecessariosPorGrupo(taxaBase: number, efeitoRelativo = 0.2): number | null {
  const p1 = taxaBase;
  const p2 = taxaBase * (1 + efeitoRelativo);
  if (!(p1 > 0) || p2 >= 1 || !(efeitoRelativo > 0)) return null;
  const variancia = p1 * (1 - p1) + p2 * (1 - p2);
  return Math.ceil(((Z_95 + Z_PODER_80) ** 2 * variancia) / (p2 - p1) ** 2);
}
