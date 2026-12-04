// Fonte do Google da Loja (Aparência, `fonte_google`) no Botão, no Selo e no cartão de acerto. A folha
// vem da API da tone (`/fontes/css`), não do Google: o IP da Cliente não sai da tone e a página não
// libera outro host. Só entra na página quando algo da tone vai aparecer (o Grupo de controle sem
// Botão não baixa nada). O `@font-face` do documento vale dentro do shadow DOM.
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { FONTE_GOOGLE, pilhaDeFonte, urlDaFonteGoogle } from "@tone/contracts/tema";

const ATRIBUTO = "data-tone-fonte";
let api: string | undefined;

/** A API de onde a folha vem; chamado uma vez pelo `iniciar`. */
export function prepararFonte(urlApi: string): void {
  api = urlApi;
}

/**
 * A `font-family` do elemento: a fonte do Google (carregada aqui, uma vez por página), a fonte da
 * página que a Loja informou e a reserva. Falha ao carregar só deixa a reserva.
 */
export function usarFonte(tema: TemaDoWidget, reserva: string): string {
  const familia = tema.fonte_google;
  if (api && familia && FONTE_GOOGLE.test(familia) && !document.querySelector(`link[${ATRIBUTO}]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = urlDaFonteGoogle(api, familia);
    link.setAttribute(ATRIBUTO, "");
    document.head.appendChild(link);
  }
  // "inherit" não vale dentro da lista: a reserva vira a fonte que a página usa de fato.
  const reservaNaLista = reserva === "inherit" ? fonteDaPagina() || "sans-serif" : reserva;
  // Sem fonte da Loja, "inherit" também não serve: dentro do atalho `font` ele invalida a declaração
  // inteira e o Botão cai no Times. Fica a família da página.
  return pilhaDeFonte(tema, reservaNaLista) ?? reservaNaLista;
}

/** A `font-family` do corpo da página, para cair nela se a fonte do Google não carregar. */
function fonteDaPagina(): string {
  return document.body ? getComputedStyle(document.body).fontFamily : "";
}
