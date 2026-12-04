// Protocolo postMessage entre o loader (página da Loja) e o Widget (iframe) — docs/arquitetura.md,
// "Recomendação", passos 3 a 5. Só tipos e um verificador mínimo, sem zod: o loader tem orçamento de
// 15 KB gzip e não pode puxar dependência. Quem recebe confere sempre a origem (`event.origin`) e o
// marcador `tone: 1` antes de agir.
//
// O iframe abre com `loja`, `visitante`, `linha` e `cliente?` na URL; o resto chega pela mensagem
// `iniciar`. Nada aqui carrega dado de pele: só ids de Linha, Tom, Variante e Recomendação.

/** Versão do protocolo; muda só com quebra de compatibilidade. */
export const PROTOCOLO_TONE = 1 as const;

/** Tema da Loja aplicado no Widget (RF-206). */
export interface TemaDoWidget {
  cor_primaria: string;
  cor_texto_primaria: string;
  fonte: string | null;
  /**
   * Família do Google Fonts (`FONTE_GOOGLE`), carregada pela API da tone. Vai na frente de `fonte`.
   * Opcional: `/l/{loja}.js` em cache de antes do campo não o traz.
   */
  fonte_google?: string | null;
  raio_px: number;
  /** Fotos das bases de outras marcas na busca da Âncora (G37). Ausente = não mostra. */
  fotos_das_ancoras?: boolean;
  /** Textos que a Loja pode trocar; chave ausente usa o texto padrão do Widget. */
  textos: Partial<Record<string, string>>;
}

// ── Loader → Widget ──────────────────────────────────────────────────────────

/** Resposta do loader a `pronto`: o tema e em que tela abrir (o Selo abre no resultado, #18). */
export interface MensagemIniciar {
  tone: typeof PROTOCOLO_TONE;
  tipo: "iniciar";
  tema: TemaDoWidget;
  abrir_em: "inicio" | "resultado";
  /**
   * O produto da página, para o Widget mostrar de qual base fala: o nome da Linha (da API) e a foto
   * principal que a página publica (`og:image`, só https). Opcional: loader antigo não manda.
   */
  produto?: ProdutoDaPagina;
}

/** O produto da PDP como o Widget mostra. A foto é a da Loja, nunca de outra marca. */
export interface ProdutoDaPagina {
  nome: string;
  imagem: string | null;
}

/** Resultado de um pedido `carrinho` do Widget, com o mesmo `pedido` para casar. */
export interface MensagemCarrinhoResultado {
  tone: typeof PROTOCOLO_TONE;
  tipo: "carrinho_resultado";
  pedido: string;
  ok: boolean;
  /** Sem estoque, falha da plataforma etc. O Widget mostra mensagem e não tenta de novo sozinho. */
  erro?: "sem_estoque" | "falha";
}

export type MensagemDoLoader = MensagemIniciar | MensagemCarrinhoResultado;

// ── Widget → loader ──────────────────────────────────────────────────────────

/** O iframe carregou e espera `iniciar`. */
export interface MensagemPronto {
  tone: typeof PROTOCOLO_TONE;
  tipo: "pronto";
}

/** Fechar o modal/gaveta. */
export interface MensagemFechar {
  tone: typeof PROTOCOLO_TONE;
  tipo: "fechar";
  /**
   * Para onde a Cliente quer ir ao fechar: o carrinho da Loja, ou o produto de outra Linha que o Sem
   * tom sugeriu (pelo handle). O loader monta a URL pelo adapter; sem adapter que saiba, só fecha.
   */
  ir?: DestinoDoWidget;
}

export type DestinoDoWidget = { tipo: "carrinho" } | { tipo: "produto"; handle: string };

/**
 * Uma Recomendação saiu (`POST recomendacoes`); o loader dispara `tone:recomendacao` e, quando o
 * Widget fecha, pede o Selo de novo à API (o Perfil só existe com consentimento).
 */
export interface MensagemRecomendacao {
  tone: typeof PROTOCOLO_TONE;
  tipo: "recomendacao";
  /** `id` devolvido pela API; vira `_tone_rec` no carrinho. */
  recomendacao: string;
  linha: string;
  /** Tom principal; ausente quando o resultado é Sem tom. */
  tom?: string;
}

/** Adicionar a Variante ao carrinho pelo adapter da plataforma, gravando `_tone_vid` e `_tone_rec`. */
export interface MensagemCarrinho {
  tone: typeof PROTOCOLO_TONE;
  tipo: "carrinho";
  /** Id único deste pedido, gerado pelo Widget, devolvido em `carrinho_resultado`. */
  pedido: string;
  /** Id externo da Variante na plataforma (o `variante.id` da API). */
  variante: string;
  recomendacao: string;
  quantidade: number;
}

/** A Cliente apagou os dados: o loader esconde o Selo e esquece o grupo guardado (a API apagou o Visitante). */
export interface MensagemPerfilApagado {
  tone: typeof PROTOCOLO_TONE;
  tipo: "perfil_apagado";
}

export type MensagemDoWidget =
  | MensagemPronto
  | MensagemFechar
  | MensagemRecomendacao
  | MensagemCarrinho
  | MensagemPerfilApagado;

const TIPOS_DO_LOADER: ReadonlySet<string> = new Set<MensagemDoLoader["tipo"]>(["iniciar", "carrinho_resultado"]);
const TIPOS_DO_WIDGET: ReadonlySet<string> = new Set<MensagemDoWidget["tipo"]>([
  "pronto",
  "fechar",
  "recomendacao",
  "carrinho",
  "perfil_apagado",
]);

function ehDaTone(dado: unknown, tipos: ReadonlySet<string>): boolean {
  if (typeof dado !== "object" || dado === null) return false;
  const m = dado as { tone?: unknown; tipo?: unknown };
  return m.tone === PROTOCOLO_TONE && typeof m.tipo === "string" && tipos.has(m.tipo);
}

/** Verificação de forma mínima; a origem do `MessageEvent` é conferida por quem recebe. */
export function ehMensagemDoLoader(dado: unknown): dado is MensagemDoLoader {
  return ehDaTone(dado, TIPOS_DO_LOADER);
}

export function ehMensagemDoWidget(dado: unknown): dado is MensagemDoWidget {
  return ehDaTone(dado, TIPOS_DO_WIDGET);
}
