// Página de Loja de mentira para os testes: fixture HTML, `ShopifyAnalytics.meta`, `fetch` gravado
// (API da tone e Ajax API da Shopify) e mensagens do iframe do Widget.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { sortearGrupo } from "@tone/engine/sorteio";
import { vi } from "vitest";

export const LOJA_ID = "5b6c2f0e-8d1a-4c7e-9f3b-2a1d0c9e8f7a";
export const LINHA = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
export const REC = "11111111-2222-4333-8444-555555555555";

export function config(extra: Partial<ConfigDoLoader> = {}): ConfigDoLoader {
  return {
    api: "https://api.tone.test",
    widget: "https://widget.tone.test",
    loja: "marca",
    loja_id: LOJA_ID,
    plataforma: "shopify",
    controle_pct: 15,
    tema: { cor_primaria: "#123456", cor_texto_primaria: "#ffffff", fonte: null, raio_px: 8, textos: {} },
    seletores: {},
    ...extra,
  };
}

/** Um id de Visitante que o sorteio (com o uuid da Loja) põe no grupo pedido. */
export function visitanteNoGrupo(grupo: "tone" | "controle", pct = 15): string {
  for (let i = 0; ; i++) {
    const id = `visitante-${i}`;
    if (sortearGrupo(id, LOJA_ID, pct) === grupo) return id;
  }
}

export const PDP = readFileSync(join(import.meta.dirname, "fixtures/pdp-shopify.html"), "utf8");

type Chamada = { url: string; metodo: string; corpo: unknown };

/**
 * Monta a página: HTML, meta da Shopify, Visitante salvo e `fetch` que responde `produto` com
 * `respostaProduto` (ou nunca responde, com `"pendurar"`) e `visitante` com `respostaVisitante`.
 * Devolve as chamadas gravadas.
 */
export function montarPagina(opcoes: {
  visitante: string;
  html?: string;
  meta?: unknown;
  respostaProduto?: { status: number; corpo?: unknown } | "pendurar";
  /** `GET visitante`: padrão, grupo tone sem Selo. Função: decide a cada chamada. */
  respostaVisitante?: { status: number; corpo?: unknown } | (() => { status: number; corpo?: unknown });
  carrinho?: { add: number; update: number };
  /** `GET acerto/pendente`: padrão, 404 (nada pendente). `"pendurar"`: nunca responde. */
  respostaAcerto?: { status: number; corpo?: unknown } | "pendurar";
  /** `POST acerto`: padrão 204. */
  statusAcao?: number;
}) {
  document.head.innerHTML = "";
  document.body.removeAttribute("style");
  document.body.innerHTML = opcoes.html ?? PDP;
  document.documentElement.style.overflow = "";
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("tone_vid", opcoes.visitante);
  const w = window as unknown as Record<string, unknown>;
  delete w.tone;
  delete w.dataLayer;
  w.ShopifyAnalytics = {
    meta: opcoes.meta ?? { page: { pageType: "product", resourceId: 9001 }, product: { id: 9001 } },
  };
  Object.defineProperty(navigator, "sendBeacon", { value: undefined, configurable: true });

  const chamadas: Chamada[] = [];
  const resposta = opcoes.respostaProduto ?? {
    status: 200,
    corpo: { linha: { id: LINHA, nome: "Base Matte", marca: "Marca" }, tons: [] },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const corpo = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
      chamadas.push({ url: String(url), metodo: init.method ?? "GET", corpo });
      const pendurar = () =>
        new Promise<Response>((_, rejeitar) =>
          init.signal?.addEventListener("abort", () => rejeitar(new DOMException("abort", "AbortError"))),
        );
      if (String(url).includes("/acerto/pendente?")) {
        const a = opcoes.respostaAcerto ?? { status: 404 };
        if (a === "pendurar") return pendurar();
        return new Response(JSON.stringify(a.corpo ?? { erro: "acerto_nao_encontrado" }), { status: a.status });
      }
      if (String(url).endsWith("/acerto")) return new Response(null, { status: opcoes.statusAcao ?? 204 });
      if (String(url).includes("/produto?")) {
        if (resposta === "pendurar") return pendurar();
        return new Response(JSON.stringify(resposta.corpo ?? { erro: "produto_nao_encontrado" }), {
          status: resposta.status,
        });
      }
      if (String(url).includes("/visitante?")) {
        const v = opcoes.respostaVisitante ?? { status: 200, corpo: { grupo: "tone", selo: null } };
        const { status, corpo: c } = typeof v === "function" ? v() : v;
        return new Response(JSON.stringify(c ?? { erro: "falha" }), { status });
      }
      if (String(url) === "/cart/add.js") return new Response("{}", { status: opcoes.carrinho?.add ?? 200 });
      if (String(url) === "/cart/update.js") return new Response("{}", { status: opcoes.carrinho?.update ?? 200 });
      return new Response("{}", { status: 202 });
    }),
  );
  return chamadas;
}

/** Espera as promessas pendentes (fetch de mentira, `then` do loader). */
export const esperar = () => new Promise((r) => setTimeout(r, 0));

export const iframeDoWidget = () => document.querySelector<HTMLIFrameElement>("[data-tone-widget] iframe");

/** Mensagem do iframe para a página, como o navegador entregaria. */
export function doWidget(dado: unknown, origem = "https://widget.tone.test", fonte?: unknown) {
  const evento = new MessageEvent("message", { data: dado, origin: origem });
  Object.defineProperty(evento, "source", { value: fonte ?? iframeDoWidget()?.contentWindow ?? null });
  window.dispatchEvent(evento);
}

/** O que o loader mandou para o iframe (`postMessage` do contentWindow). */
export function espionarIframe(): { mensagens: unknown[]; origens: string[] } {
  const frame = iframeDoWidget();
  const mensagens: unknown[] = [];
  const origens: string[] = [];
  // Com o carregamento de iframe desligado o happy-dom não cria a janela: entra uma de mentira.
  const janela = {
    postMessage(m: unknown, o: string) {
      mensagens.push(m);
      origens.push(o);
    },
  };
  if (frame) Object.defineProperty(frame, "contentWindow", { configurable: true, value: janela });
  return { mensagens, origens };
}

export const botaoNaPagina = () => document.querySelector("[data-tone-host]")?.shadowRoot?.querySelector("button");

export const eventosEnviados = (chamadas: Chamada[]) =>
  chamadas
    .filter((c) => c.url.endsWith("/eventos"))
    .flatMap((c) => (c.corpo as { eventos: { tipo: string }[] }).eventos.map((e) => e.tipo));

/** O cartão da Pergunta de acerto (shadow root do host fixo), ou `null`. */
export const cartaoDeAcerto = () =>
  document.querySelector("[data-tone-acerto-host]")?.shadowRoot?.querySelector("section") ?? null;

/** Uma Pergunta de acerto pendente como `GET acerto/pendente` devolve. */
export const ITEM_ACERTO = "33333333-4444-4555-8666-777777777777";
export const acertoPendente = (tom: { hex?: string | null; swatch_url?: string | null } = {}) => ({
  status: 200,
  corpo: {
    item: ITEM_ACERTO,
    linha: { id: LINHA, nome: "Base Matte", marca: "Marca" },
    tom: {
      id: "22222222-3333-4444-8555-666666666666",
      codigo: "230",
      nome: "Bege",
      hex: "#c8a080",
      swatch_url: "https://cdn.loja.test/swatch-230.png",
      ...tom,
    },
  },
});

export const seloNaPagina = () =>
  document.querySelector("[data-tone-selo-host]")?.shadowRoot?.querySelector("button") ?? null;

/** Um Tom como `GET visitante` devolve no Selo. */
export const tomDoSelo = (codigo: string, nome: string | null = null, hex: string | null = "#c8a080") => ({
  id: "22222222-3333-4444-8555-666666666666",
  codigo,
  nome,
  hex,
  swatch_url: null,
});
