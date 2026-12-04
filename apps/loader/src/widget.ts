// Abre o Widget num iframe de tela cheia (o Widget desenha o modal ou a gaveta dentro dele) e fala o
// protocolo de @tone/contracts/mensagens: `pronto` → `iniciar`; `recomendacao`; `carrinho` →
// `carrinho_resultado`; `fechar`; `perfil_apagado`. Só aceita mensagens da origem do Widget e do
// próprio iframe. Adaptado de toneorg/widget@542cd9e:loader/src/panel.ts (sem foto, sem histórico).
import {
  ehMensagemDoWidget,
  type MensagemDoLoader,
  type MensagemDoWidget,
  type MensagemIniciar,
  PROTOCOLO_TONE,
  type TemaDoWidget,
} from "@tone/contracts/mensagens";

/** Sem `pronto` até aqui, o loader fecha o iframe: a Loja volta ao normal. */
export const ESPERA_PRONTO_MS = 8000;
const ATRIBUTO = "data-tone-widget";

export type OpcoesDoWidget = {
  /** URL do Widget, da config. */
  url: string;
  loja: string;
  visitante: string;
  linha: string;
  cliente: string | undefined;
  tema: TemaDoWidget;
  /** Tela em que o Widget abre: o Selo inline abre no resultado (#18). */
  abrirEm: MensagemIniciar["abrir_em"];
  /** Mensagens do Widget depois de `pronto` (o loader responde `carrinho` por `responder`). */
  aoReceber(msg: MensagemDoWidget, responder: (m: MensagemDoLoader) => void): void;
  aoFechar(): void;
};

export function abrirWidget(o: OpcoesDoWidget): { fechar(): void } {
  const origem = new URL(o.url, location.href).origin;
  const params = new URLSearchParams({ loja: o.loja, visitante: o.visitante, linha: o.linha });
  if (o.cliente) params.set("cliente", o.cliente);
  const src = new URL(o.url, location.href);
  src.search = params.toString();
  if (!src.pathname.endsWith("/")) src.pathname += "/";

  const camada = document.createElement("div");
  camada.setAttribute(ATRIBUTO, "");
  camada.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.35)";
  const frame = document.createElement("iframe");
  frame.title = o.tema.textos.botao || "tone";
  frame.src = src.toString();
  frame.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;color-scheme:normal";
  frame.setAttribute("allowtransparency", "true");
  camada.append(frame);

  const html = document.documentElement;
  const overflowAntes = html.style.overflow;
  const focoAntes = focoProfundo();
  html.style.overflow = "hidden";
  document.body.append(camada);

  let aberto = true;
  let pronto = false;
  const responder = (m: MensagemDoLoader) => frame.contentWindow?.postMessage(m, origem);

  const fechar = (): void => {
    if (!aberto) return;
    aberto = false;
    clearTimeout(espera);
    removeEventListener("message", aoMensagem);
    document.removeEventListener("keydown", aoTeclar);
    camada.remove();
    html.style.overflow = overflowAntes;
    focoAntes?.focus?.();
    o.aoFechar();
  };

  const aoMensagem = (e: MessageEvent): void => {
    if (e.origin !== origem || e.source !== frame.contentWindow || !ehMensagemDoWidget(e.data)) return;
    const msg = e.data;
    if (msg.tipo === "pronto") {
      pronto = true;
      clearTimeout(espera);
      // O Widget desenha o próprio fundo a partir daqui.
      camada.style.background = "transparent";
      responder({ tone: PROTOCOLO_TONE, tipo: "iniciar", tema: o.tema, abrir_em: o.abrirEm });
      frame.focus();
    } else if (msg.tipo === "fechar") fechar();
    else if (pronto) o.aoReceber(msg, responder); // nada de carrinho antes do `iniciar`
  };
  // Esc com o foco ainda na página (antes do Widget pegar o foco).
  const aoTeclar = (e: KeyboardEvent): void => {
    if (e.key === "Escape") fechar();
  };
  const espera = setTimeout(fechar, ESPERA_PRONTO_MS);
  addEventListener("message", aoMensagem);
  document.addEventListener("keydown", aoTeclar);

  return { fechar };
}

/**
 * O elemento que tem o foco, descendo pelos shadow roots: o Botão vive num shadow DOM, e
 * `document.activeElement` daria o host (um `div` que não recebe foco). Ao fechar, o foco volta a ele (WCAG 2.4.3).
 */
function focoProfundo(): HTMLElement | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el as HTMLElement | null;
}
