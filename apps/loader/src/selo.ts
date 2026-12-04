// O Selo inline (RF-403): "Seu tom nesta base: {Tom}" na PDP de uma Linha mapeada, para quem tem
// Perfil, num shadow root como o Botão. O clique abre o Widget já no resultado.
//
// Espaço reservado (CLS zero): o tema põe `<div data-tone-selo style="min-height:44px">` e o loader
// só desenha dentro dele. Sem esse espaço, o Selo entra logo depois do Botão (pode deslocar o que vem
// abaixo, como o Botão sem espaço). Sem Selo, erro ou Grupo de controle: o espaço fica vazio.
import type { SeloInline } from "@tone/contracts";
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { TEXTOS_PADRAO } from "@tone/contracts/tema";
import { usarFonte } from "./fonte.ts";

export const ATRIBUTO_ESPACO_SELO = "data-tone-selo";
const ATRIBUTO_HOST = "data-tone-selo-host";
/** Altura do alvo de toque, a mesma que o tema reserva. */
export const ALTURA_SELO_PX = 44;
const HEX = /^#[0-9a-f]{3,8}$/i;

// `color` e `font-family` vêm da página: o Selo é uma frase do PDP, não um botão da tone.
const ESTILO = `:host{all:initial;display:block;color:inherit;font-family:inherit}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;min-height:${ALTURA_SELO_PX}px;font-size:14px;line-height:1.3;cursor:pointer;-webkit-tap-highlight-color:transparent}
b{font-weight:600;text-decoration:underline;text-underline-offset:3px}
i{width:14px;height:14px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.2)}
button:focus-visible{outline:2px solid var(--c);outline-offset:2px}`;

/** "230 Bege" ou "230"; pelo Quiz, "230 ou 240". */
export const rotuloDosTons = (selo: SeloInline): string =>
  selo.tons.map((t) => (t.nome && !t.nome.includes(t.codigo) ? `${t.codigo} ${t.nome}` : t.codigo)).join(" ou ");

export function esconderSelo(): void {
  for (const host of document.querySelectorAll(`[${ATRIBUTO_HOST}]`)) host.remove();
}

/**
 * Desenha o Selo (trocando o que já houver) e devolve o botão dele, ou `null` quando não há onde pôr:
 * sem espaço reservado e sem Botão na página.
 */
export function mostrarSelo(
  selo: SeloInline,
  tema: TemaDoWidget,
  depoisDe: Element | null,
  aoClicar: () => void,
): HTMLButtonElement | null {
  esconderSelo();
  const espaco = document.querySelector(`[${ATRIBUTO_ESPACO_SELO}]`);
  if (!espaco && !depoisDe?.parentNode) return null;

  const host = document.createElement("div");
  host.setAttribute(ATRIBUTO_HOST, "");
  host.style.setProperty("--c", tema.cor_primaria);
  if (tema.fonte || tema.fonte_google) host.style.fontFamily = usarFonte(tema, "inherit");

  const raiz = host.attachShadow({ mode: "open" });
  const estilo = document.createElement("style");
  estilo.textContent = ESTILO;
  const botao = document.createElement("button");
  botao.type = "button";
  botao.setAttribute("aria-haspopup", "dialog");
  const hex = selo.tons[0]?.hex;
  if (hex && HEX.test(hex)) {
    const amostra = document.createElement("i");
    amostra.setAttribute("aria-hidden", "true");
    amostra.style.background = hex;
    botao.append(amostra);
  }
  const tons = document.createElement("b");
  tons.textContent = rotuloDosTons(selo);
  botao.append(`${tema.textos.selo || TEXTOS_PADRAO.selo} `, tons);
  botao.addEventListener("click", aoClicar);
  raiz.append(estilo, botao);

  if (espaco) espaco.append(host);
  else depoisDe?.parentNode?.insertBefore(host, depoisDe.nextSibling);
  return botao;
}
