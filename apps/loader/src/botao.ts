// O Botão "Descubra seu tom" (RF-104), num shadow root para o CSS da Loja e o nosso não se tocarem.
//
// Espaço reservado (CLS zero): o tema (app block da Shopify ou snippet) põe na página um
// `<div data-tone-botao style="min-height:48px">` e o loader só desenha dentro dele, sem mudar o
// tamanho. Erro, timeout, PDP sem Linha e Grupo de controle deixam esse espaço vazio: nada se mexe.
// Sem o espaço no tema, o Botão entra junto do seletor da config ou do formulário de compra, quando
// a API responde (pode deslocar o que vem abaixo: por isso o app block é o caminho da Shopify).
// Adaptado de toneorg/widget@542cd9e:loader/src/button.ts.
import type { SeletoresDaLoja } from "@tone/contracts/loader";
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { TEXTOS_PADRAO } from "@tone/contracts/tema";
import { consultar } from "./dom.ts";
import { usarFonte } from "./fonte.ts";

export const ATRIBUTO_ESPACO = "data-tone-botao";
const ATRIBUTO_HOST = "data-tone-host";
export const ALTURA_PX = 48;

const ESTILO = `:host{all:initial;display:block}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;height:${ALTURA_PX}px;padding:0 20px;font:600 16px/1.2 var(--f);color:var(--t);background:var(--c);border-radius:var(--r);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:scale 150ms cubic-bezier(.2,0,0,1),opacity 150ms}
button:hover{opacity:.92}
button:active{scale:.96}
button:focus-visible{outline:2px solid var(--c);outline-offset:3px}
small{font-weight:400;opacity:.75;margin-left:8px;font-size:12px}
@media (prefers-reduced-motion:reduce){button{transition:none}button:active{scale:none}}`;

/** O espaço reservado pelo tema, se houver. */
export const espacoReservado = (): HTMLElement | null => document.querySelector<HTMLElement>(`[${ATRIBUTO_ESPACO}]`);

/**
 * Desenha o Botão e devolve o elemento dele, ou `null` quando não há onde pôr (sem espaço reservado
 * e sem âncora na página): aí nada aparece.
 */
export function mostrarBotao(
  tema: TemaDoWidget,
  seletores: SeletoresDaLoja,
  ancoraPadrao: string | undefined,
  aoClicar: () => void,
): HTMLButtonElement | null {
  const existente = document.querySelector(`[${ATRIBUTO_HOST}]`);
  if (existente) return existente.shadowRoot?.querySelector("button") ?? null;

  const espaco = espacoReservado();
  const ancora = espaco ? null : (consultar(seletores.botao) ?? consultar(ancoraPadrao));
  if (!espaco && !ancora?.parentNode) return null;

  const host = document.createElement("div");
  host.setAttribute(ATRIBUTO_HOST, "");
  const s = host.style;
  if (!espaco) s.margin = "12px 0";
  s.setProperty("--c", tema.cor_primaria);
  s.setProperty("--t", tema.cor_texto_primaria);
  s.setProperty("--r", `${tema.raio_px}px`);
  s.setProperty("--f", usarFonte(tema, "inherit"));

  const raiz = host.attachShadow({ mode: "open" });
  const estilo = document.createElement("style");
  estilo.textContent = ESTILO;
  const botao = document.createElement("button");
  botao.type = "button";
  botao.setAttribute("aria-haspopup", "dialog");
  botao.textContent = tema.textos.botao || TEXTOS_PADRAO.botao;
  const selo = document.createElement("small");
  selo.textContent = "por tone";
  botao.append(selo);
  botao.addEventListener("click", aoClicar);
  raiz.append(estilo, botao);

  if (espaco) espaco.append(host);
  else if (ancora?.parentNode) {
    ancora.parentNode.insertBefore(host, seletores.posicao === "antes" ? ancora : ancora.nextSibling);
  }
  return botao;
}

/** O elemento do Botão na página da Loja (o host do shadow root), para o Selo entrar depois dele. */
export const hostDoBotao = (): Element | null => document.querySelector(`[${ATRIBUTO_HOST}]`);

/** Chama `aoVer` uma vez, quando o Botão entra na tela (`botao_visto`). */
export function observarVisto(el: Element, aoVer: () => void): void {
  if (typeof IntersectionObserver === "undefined") {
    aoVer();
    return;
  }
  const obs = new IntersectionObserver((entradas) => {
    if (entradas.some((e) => e.isIntersecting)) {
      obs.disconnect();
      aoVer();
    }
  });
  obs.observe(el);
}
