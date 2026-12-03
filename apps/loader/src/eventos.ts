// Eventos: para a página da Loja (`dataLayer` e `postMessage`, RF-106, para o GA dela) e, em lote,
// para a API (`POST /v1/lojas/{loja}/eventos`). Perder um evento é aceitável; quebrar a página, não.
// Adaptado de toneorg/widget@542cd9e:loader/src/events.ts.
import type { TipoDeEvento } from "@tone/contracts";
import type { Grupo } from "@tone/engine";

/** Eventos que a Loja recebe na página (RF-106), sempre com o prefixo `tone:`. */
export type EventoDaPagina =
  | Extract<TipoDeEvento, "botao_visto" | "selo_visto" | "widget_aberto" | "carrinho">
  | "recomendacao"
  | "pedido";

export type DadosDoEvento = { linha?: string; recomendacao?: string; tom?: string; pedido?: string };

type Pendente = { tipo: TipoDeEvento; linha?: string; recomendacao?: string };

const ESPERA_MS = 1000;
/** `MAX_EVENTOS_POR_LOTE` do contrato da API. */
const MAX_POR_LOTE = 50;

/** POST sem preflight: `text/plain` mantém a requisição "simples" (a API lê o JSON assim mesmo). */
export const postarTexto = (url: string, corpo: unknown): Promise<Response> =>
  fetch(url, {
    method: "POST",
    body: JSON.stringify(corpo),
    keepalive: true,
    credentials: "omit",
    headers: { "Content-Type": "text/plain" },
  });

/** `sendBeacon` sobrevive à saída da página; sem ele, `fetch` com `keepalive`. */
export function enviar(url: string, corpo: unknown): void {
  try {
    if (navigator.sendBeacon?.(url, new Blob([JSON.stringify(corpo)], { type: "text/plain" }))) return;
  } catch {
    // cai para o fetch
  }
  postarTexto(url, corpo).catch(() => {});
}

export function criarEventos(ctx: { api: string; loja: string; visitante: string; grupo: Grupo }) {
  let fila: Pendente[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const url = `${ctx.api}/v1/lojas/${encodeURIComponent(ctx.loja)}/eventos`;

  const descarregar = (): void => {
    clearTimeout(timer);
    timer = undefined;
    while (fila.length > 0) {
      enviar(url, { visitante: ctx.visitante, eventos: fila.slice(0, MAX_POR_LOTE) });
      fila = fila.slice(MAX_POR_LOTE);
    }
  };

  addEventListener("pagehide", descarregar);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") descarregar();
  });

  /** Entra no próximo lote para a API. */
  const registrar = (tipo: TipoDeEvento, dados: Omit<Pendente, "tipo"> = {}): void => {
    fila.push({ tipo, ...dados });
    if (fila.length >= MAX_POR_LOTE) descarregar();
    else timer ??= setTimeout(descarregar, ESPERA_MS);
  };

  /** Avisa a página da Loja: `dataLayer.push` (GTM/GA) e `postMessage` na própria janela. */
  const pagina = (nome: EventoDaPagina, dados: DadosDoEvento = {}): void => {
    const event = `tone:${nome}`;
    const tone = { ...dados, grupo: ctx.grupo };
    try {
      const w = window as unknown as { dataLayer?: unknown[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ event, tone });
    } catch {
      // dataLayer de terceiro quebrado: segue sem ele
    }
    try {
      window.postMessage({ event, tone }, location.origin);
    } catch {
      // origem opaca (ex.: about:blank): sem postMessage
    }
  };

  return {
    registrar,
    pagina,
    /** Para a API e para a página, quando o evento existe nos dois lados. */
    emitir(tipo: TipoDeEvento & EventoDaPagina, dados: Omit<Pendente, "tipo"> = {}): void {
      registrar(tipo, dados);
      pagina(tipo, dados);
    },
    descarregar,
  };
}

export type Eventos = ReturnType<typeof criarEventos>;
