// Tema da Loja (RF-206): cores, fonte, raio e textos, vindos do `iniciar`. Tudo é conferido antes de
// virar CSS: valor fora da regra fica com o padrão, para um tema quebrado não quebrar o Widget.
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import {
  CONTRASTE_MINIMO,
  contraste,
  FONTE_CSS,
  FONTE_GOOGLE,
  pilhaDeFonte,
  RAIO_MAX_PX,
  urlDaFonteGoogle,
} from "@tone/contracts/tema";

export interface TemaAplicado {
  cor: string;
  corTexto: string;
  fonte: string | null;
  /** Família do Google Fonts, carregada pela API da tone (`/fontes/css`). */
  fonteGoogle: string | null;
  raio: number;
}

export const TEMA_PADRAO: TemaAplicado = {
  cor: "#1f1f1f",
  corTexto: "#ffffff",
  fonte: null,
  fonteGoogle: null,
  raio: 12,
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * O tema conferido. Se o texto da Loja sobre a cor primária não chega a 4,5:1 (AA), o Widget troca o
 * texto por preto ou branco, o que tiver mais contraste: acessibilidade vale mais que o texto exato.
 */
export function aplicarTema(t: TemaDoWidget | null | undefined): TemaAplicado {
  if (!t) return TEMA_PADRAO;
  const cor = HEX.test(t.cor_primaria) ? t.cor_primaria : TEMA_PADRAO.cor;
  let corTexto = HEX.test(t.cor_texto_primaria) ? t.cor_texto_primaria : TEMA_PADRAO.corTexto;
  if (contraste(cor, corTexto) < CONTRASTE_MINIMO)
    corTexto = contraste(cor, "#000000") >= contraste(cor, "#ffffff") ? "#000000" : "#ffffff";
  const fonte = t.fonte && FONTE_CSS.test(t.fonte) ? t.fonte : null;
  const fonteGoogle = t.fonte_google && FONTE_GOOGLE.test(t.fonte_google) ? t.fonte_google : null;
  const raio = Number.isFinite(t.raio_px)
    ? Math.min(RAIO_MAX_PX, Math.max(0, Math.round(t.raio_px)))
    : TEMA_PADRAO.raio;
  return { cor, corTexto, fonte, fonteGoogle, raio };
}

/** Variáveis CSS do tema, para pôr no elemento raiz. */
export function variaveisDoTema(t: TemaAplicado): Record<string, string> {
  return {
    "--cor": t.cor,
    "--cor-texto": t.corTexto,
    "--raio": `${t.raio}px`,
    ...(t.fonte || t.fonteGoogle
      ? { "--fonte": pilhaDeFonte({ fonte: t.fonte, fonte_google: t.fonteGoogle }, "system-ui, sans-serif") ?? "" }
      : {}),
  };
}

/**
 * Põe o tema no elemento raiz do documento do Widget e, com fonte do Google, a folha dela (pela API
 * da tone, a mesma origem do iframe em produção: o CSP `font-src 'self'` basta).
 */
export function aplicarNoDocumento(t: TemaAplicado, urlApi?: string, doc: Document = document): void {
  const raiz = doc.documentElement;
  for (const [nome, valor] of Object.entries(variaveisDoTema(t))) raiz.style.setProperty(nome, valor);
  if (urlApi && t.fonteGoogle && !doc.querySelector("link[data-tone-fonte]")) {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = urlDaFonteGoogle(urlApi, t.fonteGoogle);
    link.setAttribute("data-tone-fonte", "");
    doc.head.appendChild(link);
  }
}
