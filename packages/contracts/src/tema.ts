// Padrões do tema da Loja e a conta de contraste (RF-206, RF-804), sem zod: o loader (15 KB gzip) e
// o Widget importam daqui, e o painel usa os mesmos valores na prévia da Aparência (que roda no
// navegador, sem carregar zod).
import type { TemaDoWidget } from "./mensagens.ts";

/** Tema de uma Loja que nunca salvou Aparência (o que `/l/{loja}.js` embute). */
export const TEMA_PADRAO: TemaDoWidget = {
  cor_primaria: "#292420",
  cor_texto_primaria: "#ffffff",
  fonte: null,
  fonte_google: null,
  raio_px: 8,
  textos: {},
};

/**
 * Textos que a Loja troca no painel (chaves de `tema.textos`), com o padrão de cada um. `botao` e
 * `selo` são do loader; os outros, do Widget.
 */
export const TEXTOS_PADRAO = {
  botao: "Descubra seu tom",
  selo: "Seu tom nesta base:",
  titulo_inicio: "Descubra seu tom nesta base",
  lead_inicio: "Diga qual base você já usa e gosta, ou responda 5 perguntas rápidas. Sem foto, leva um minuto.",
  botao_comecar: "Começar",
  botao_carrinho: "Adicionar ao carrinho",
} as const;

/** Maior raio do Botão e do Widget, em px. */
export const RAIO_MAX_PX = 24;

/**
 * Família de fonte em CSS que a página da Loja já carrega: letras sem acento, números, espaço,
 * vírgula, hífen e aspas (nada de `;` ou `(`), até 80 caracteres. Loader, Widget e painel aceitam
 * a mesma coisa.
 */
export const FONTE_CSS = /^[A-Za-z0-9 ,'"-]{1,80}$/;

/**
 * Nome de família do Google Fonts que a Loja escolheu no painel (o catálogo está em
 * `@tone/contracts/fontes-google`). Loader e Widget só conferem a forma; quem confere se a família
 * existe é a API, ao salvar e no proxy.
 */
export const FONTE_GOOGLE = /^[A-Za-z0-9 ]{1,60}$/;

/**
 * Folha de estilo da fonte do Google pela API da tone (`GET /fontes/css`), que repassa o Google
 * Fonts: o navegador da Cliente não fala com o Google (o IP dela não sai da tone) e a página da Loja
 * não precisa liberar outro host.
 */
export function urlDaFonteGoogle(api: string, familia: string): string {
  return `${api.replace(/\/+$/, "")}/fontes/css?familia=${encodeURIComponent(familia)}`;
}

/**
 * A pilha de `font-family` do Botão e do Widget: a fonte do Google na frente (entre aspas), depois
 * a fonte da página que a Loja informou, depois a reserva.
 */
const PALAVRA_GLOBAL_CSS = /^(inherit|initial|unset|revert|revert-layer)$/i;

export function pilhaDeFonte(tema: Pick<TemaDoWidget, "fonte" | "fonte_google">, reserva: string): string | null {
  const google = tema.fonte_google && FONTE_GOOGLE.test(tema.fonte_google) ? `"${tema.fonte_google}"` : null;
  const pagina = tema.fonte && FONTE_CSS.test(tema.fonte) ? tema.fonte : null;
  if (!google && !pagina) return null;
  // `inherit`, `initial`… não entram numa lista de famílias: com eles, a declaração inteira é inválida
  // e o navegador cai na fonte padrão (Times). A reserva só entra se for uma família.
  const reservaValida = PALAVRA_GLOBAL_CSS.test(reserva.trim()) ? null : reserva;
  return [google, pagina, reservaValida].filter(Boolean).join(", ");
}

/** Onde o Botão entra quando o tema não reservou espaço: antes ou depois do botão de compra. */
export const POSICOES_DO_BOTAO = ["antes", "depois"] as const;
export const POSICAO_PADRAO: (typeof POSICOES_DO_BOTAO)[number] = "depois";

/** Tamanho máximo de cada texto que a Loja troca, para caber no Botão, no Selo e no Widget. */
export const MAX_TEXTO = {
  botao: 40,
  selo: 40,
  titulo_inicio: 60,
  lead_inicio: 200,
  botao_comecar: 30,
  botao_carrinho: 30,
} as const satisfies Record<keyof typeof TEXTOS_PADRAO, number>;

export type ChaveDeTexto = keyof typeof TEXTOS_PADRAO;
export const CHAVES_DE_TEXTO = Object.keys(TEXTOS_PADRAO) as ChaveDeTexto[];

/** Contraste mínimo de texto sobre a cor primária (WCAG 2.2 AA, 1.4.3). */
export const CONTRASTE_MINIMO = 4.5;

function rgb(hex: string): [number, number, number] {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1);
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminância relativa (WCAG 2.2, 1.4.3) de `#rgb` ou `#rrggbb`. */
function luminancia(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores hex, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
