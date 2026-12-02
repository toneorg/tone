// Estatística do Uplift (RF-802): tone vs Grupo de controle, com intervalo de confiança.
// Wilson e Newcombe adaptados de toneorg/widget@542cd9e:core/stats.ts.

/** z de um intervalo de 95%. */
const Z_95 = 1.96;

export type Proporcao = { sucessos: number; n: number; taxa: number; baixo: number; alto: number };
export type Intervalo = { diferenca: number; baixo: number; alto: number };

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

export type Contagem = { sucessos: number; n: number };

export type UpliftDeConversao = Intervalo & {
  tone: Proporcao;
  controle: Proporcao;
  /** Variação relativa da taxa do grupo tone sobre a do controle. Null quando o controle é zero. */
  relativo: number | null;
};

/** Uplift de uma conversão: diferença tone − controle com IC de 95%. Null se um grupo está vazio. */
export function upliftDeConversao(tone: Contagem, controle: Contagem): UpliftDeConversao | null {
  const t = wilson(tone.sucessos, tone.n);
  const c = wilson(controle.sucessos, controle.n);
  const intervalo = intervaloDaDiferenca(t, c);
  if (!t || !c || !intervalo) return null;
  return { ...intervalo, tone: t, controle: c, relativo: c.taxa > 0 ? (t.taxa - c.taxa) / c.taxa : null };
}

/** Resumo de uma métrica contínua por Visitante (ex.: receita), com variância amostral. */
export type Amostra = { n: number; media: number; variancia: number };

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
