// Tema da Loja (RF-206): cores, fonte, raio e textos, vindos do `iniciar`. Tudo é conferido antes de
// virar CSS: valor fora da regra fica com o padrão, para um tema quebrado não quebrar o Widget.
import type { TemaDoWidget } from "@tone/contracts/mensagens";

export interface TemaAplicado {
  cor: string;
  corTexto: string;
  fonte: string | null;
  raio: number;
}

export const TEMA_PADRAO: TemaAplicado = { cor: "#1f1f1f", corTexto: "#ffffff", fonte: null, raio: 12 };

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const NOME_DE_FONTE = /^[\p{L}\p{N} ,'"-]{1,80}$/u;

function rgb(hex: string): [number, number, number] {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1);
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminância relativa (WCAG 2.2, 1.4.3). */
function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/**
 * O tema conferido. Se o texto da Loja sobre a cor primária não chega a 4,5:1 (AA), o Widget troca o
 * texto por preto ou branco, o que tiver mais contraste: acessibilidade vale mais que o texto exato.
 */
export function aplicarTema(t: TemaDoWidget | null | undefined): TemaAplicado {
  if (!t) return TEMA_PADRAO;
  const cor = HEX.test(t.cor_primaria) ? t.cor_primaria : TEMA_PADRAO.cor;
  let corTexto = HEX.test(t.cor_texto_primaria) ? t.cor_texto_primaria : TEMA_PADRAO.corTexto;
  if (contraste(cor, corTexto) < 4.5)
    corTexto = contraste(cor, "#000000") >= contraste(cor, "#ffffff") ? "#000000" : "#ffffff";
  const fonte = t.fonte && NOME_DE_FONTE.test(t.fonte) ? t.fonte : null;
  const raio = Number.isFinite(t.raio_px) ? Math.min(24, Math.max(0, Math.round(t.raio_px))) : TEMA_PADRAO.raio;
  return { cor, corTexto, fonte, raio };
}

/** Variáveis CSS do tema, para pôr no elemento raiz. */
export function variaveisDoTema(t: TemaAplicado): Record<string, string> {
  return {
    "--cor": t.cor,
    "--cor-texto": t.corTexto,
    "--raio": `${t.raio}px`,
    ...(t.fonte ? { "--fonte": `${t.fonte}, system-ui, sans-serif` } : {}),
  };
}

/** Põe o tema no elemento raiz do documento do Widget. */
export function aplicarNoDocumento(t: TemaAplicado, raiz: HTMLElement = document.documentElement): void {
  for (const [nome, valor] of Object.entries(variaveisDoTema(t))) raiz.style.setProperty(nome, valor);
}
