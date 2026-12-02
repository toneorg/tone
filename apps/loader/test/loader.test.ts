import { sortearGrupo } from "@tone/engine/sorteio";
import { afterEach, describe, expect, it, vi } from "vitest";
import { iniciar, PRAZO_MS } from "../src/iniciar.ts";
import { ESPERA_PRONTO_MS } from "../src/widget.ts";
import {
  botaoNaPagina,
  config,
  doWidget,
  esperar,
  espionarIframe,
  eventosEnviados,
  iframeDoWidget,
  LINHA,
  LOJA_ID,
  montarPagina,
  REC,
  visitanteNoGrupo,
} from "./ambiente.ts";

afterEach(() => {
  // Esvazia as filas de eventos deste teste no `fetch` de mentira, antes de soltá-lo.
  window.dispatchEvent(new Event("pagehide"));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const dataLayer = () => (window as unknown as { dataLayer?: { event: string }[] }).dataLayer ?? [];
const descarregar = () => window.dispatchEvent(new Event("pagehide"));

describe("sorteio do Grupo de controle", () => {
  it("usa o uuid da Loja, como a API (sortearGrupo(visitante, lojas.id, controle_pct))", async () => {
    const visitante = visitanteNoGrupo("controle", 50);
    montarPagina({ visitante });
    await iniciar(config({ controle_pct: 50 }));
    const tone = (window as unknown as { tone: { grupo: string; visitante: string } }).tone;
    expect(tone.visitante).toBe(visitante);
    expect(tone.grupo).toBe(sortearGrupo(visitante, LOJA_ID, 50));
    expect(tone.grupo).toBe("controle");
  });

  it("Grupo de controle não vê o Botão, mas registra botao_elegivel e marca o carrinho", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("controle") });
    await iniciar(config());
    await esperar();
    expect(botaoNaPagina()).toBeFalsy();
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel"]);
    expect(chamadas.find((c) => c.url === "/cart/update.js")?.corpo).toEqual({
      attributes: { _tone_vid: (window as unknown as { tone: { visitante: string } }).tone.visitante },
    });
    expect(dataLayer().map((e) => e.event)).not.toContain("tone:botao_visto");
  });

  it("gera e guarda um id de Visitante válido quando não há um", async () => {
    montarPagina({ visitante: "" });
    localStorage.clear();
    await iniciar(config({ controle_pct: 0 }));
    const id = localStorage.getItem("tone_vid");
    expect(id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});

describe("Botão na PDP", () => {
  it("desenha dentro do espaço reservado, sem mudar o tamanho dele (CLS zero)", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    const espaco = document.querySelector<HTMLElement>("[data-tone-botao]")!;
    const antes = espaco.getAttribute("style");
    await iniciar(config({ controle_pct: 0 }));
    const botao = botaoNaPagina();
    expect(botao?.textContent).toContain("Descubra seu tom");
    expect(espaco.contains(document.querySelector("[data-tone-host]"))).toBe(true);
    expect(espaco.getAttribute("style")).toBe(antes);
    expect(chamadas[0]?.url).toBe("https://api.tone.test/v1/lojas/marca/produto?id=9001");
  });

  it("botao_visto quando o Botão entra na tela, para a API e para a página", async () => {
    let avisar: (e: { isIntersecting: boolean }[]) => void = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: typeof avisar) {
          avisar = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    await iniciar(config({ controle_pct: 0 }));
    avisar([{ isIntersecting: false }]);
    expect(dataLayer().map((e) => e.event)).not.toContain("tone:botao_visto");
    avisar([{ isIntersecting: true }]);
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel", "botao_visto"]);
    expect(dataLayer().find((e) => e.event === "tone:botao_visto")).toEqual({
      event: "tone:botao_visto",
      tone: { linha: LINHA, grupo: "tone" },
    });
  });

  it("sem espaço reservado, entra depois do formulário de compra", async () => {
    montarPagina({
      visitante: visitanteNoGrupo("tone", 0),
      html: '<form action="/cart/add"><button>Comprar</button></form><p>fim</p>',
    });
    await iniciar(config({ controle_pct: 0 }));
    expect(document.querySelector("form")?.nextElementSibling?.hasAttribute("data-tone-host")).toBe(true);
  });

  it("usa o texto e as cores do tema", async () => {
    montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    await iniciar(
      config({
        controle_pct: 0,
        tema: {
          cor_primaria: "#aa0000",
          cor_texto_primaria: "#000",
          fonte: "Inter",
          raio_px: 4,
          textos: { botao: "Ache seu tom" },
        },
      }),
    );
    const host = document.querySelector<HTMLElement>("[data-tone-host]")!;
    expect(host.style.getPropertyValue("--c")).toBe("#aa0000");
    expect(botaoNaPagina()?.textContent).toContain("Ache seu tom");
  });

  it("PDP sem Linha mapeada (404): nada aparece e nada é registrado", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0), respostaProduto: { status: 404 } });
    await iniciar(config({ controle_pct: 0 }));
    descarregar();
    expect(botaoNaPagina()).toBeFalsy();
    expect(eventosEnviados(chamadas)).toEqual([]);
  });

  it("API sem resposta em 2 s: esconde tudo", async () => {
    vi.useFakeTimers();
    montarPagina({ visitante: visitanteNoGrupo("tone", 0), respostaProduto: "pendurar" });
    const pronto = iniciar(config({ controle_pct: 0 }));
    await vi.advanceTimersByTimeAsync(PRAZO_MS);
    await pronto;
    expect(botaoNaPagina()).toBeFalsy();
  });

  it("fora da PDP não chama a API, mas publica window.tone", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0), meta: { page: { pageType: "home" } } });
    await iniciar(config({ controle_pct: 0 }));
    expect(chamadas).toEqual([]);
    expect(typeof (window as unknown as { tone: { ordered: unknown } }).tone.ordered).toBe("function");
  });

  it("erro na página (meta quebrada) não sai do loader", async () => {
    montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    Object.defineProperty(window, "ShopifyAnalytics", {
      configurable: true,
      get() {
        throw new Error("tema quebrado");
      },
    });
    await expect(iniciar(config({ controle_pct: 0 }))).resolves.toBeUndefined();
    expect(botaoNaPagina()).toBeFalsy();
    Object.defineProperty(window, "ShopifyAnalytics", { configurable: true, value: undefined, writable: true });
  });
});

describe("Widget", () => {
  async function abrir(opcoes: Partial<Parameters<typeof montarPagina>[0]> = {}) {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", ...opcoes });
    await iniciar(config({ controle_pct: 0 }));
    botaoNaPagina()!.click();
    return chamadas;
  }

  /** Abre, recebe `pronto` e limpa o `iniciar` das mensagens gravadas. */
  async function abrirPronto(opcoes: Partial<Parameters<typeof montarPagina>[0]> = {}) {
    const chamadas = await abrir(opcoes);
    const iframe = espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" });
    iframe.mensagens.length = 0;
    return { chamadas, iframe };
  }

  const carrinho = (extra: Record<string, unknown> = {}) => ({
    tone: 1,
    tipo: "carrinho",
    pedido: "p1",
    variante: "4002",
    recomendacao: REC,
    quantidade: 1,
    ...extra,
  });

  it("abre o iframe com loja, visitante, linha e cliente; responde pronto com iniciar", async () => {
    const w = window as unknown as { ShopifyAnalytics: { meta: { page: Record<string, unknown> } } };
    montarPagina({ visitante: "visitante-fixo-1" });
    w.ShopifyAnalytics.meta.page.customerId = 777;
    await iniciar(config({ controle_pct: 0 }));
    botaoNaPagina()!.click();
    const url = new URL(iframeDoWidget()!.src);
    expect(url.origin + url.pathname).toBe("https://widget.tone.test/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      loja: "marca",
      visitante: "visitante-fixo-1",
      linha: LINHA,
      cliente: "777",
    });
    expect(dataLayer().map((e) => e.event)).toContain("tone:widget_aberto");

    const iframe = espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" });
    expect(iframe.mensagens).toEqual([{ tone: 1, tipo: "iniciar", tema: config().tema, abrir_em: "inicio" }]);
    expect(iframe.origens).toEqual(["https://widget.tone.test"]);
  });

  it("ignora mensagens de outra origem ou de outra janela", async () => {
    await abrir();
    const iframe = espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" }, "https://intruso.test");
    doWidget({ tone: 1, tipo: "fechar" }, "https://widget.tone.test", window);
    expect(iframe.mensagens).toEqual([]);
    expect(iframeDoWidget()).toBeTruthy();
  });

  it("ignora carrinho antes de pronto", async () => {
    const chamadas = await abrir();
    const iframe = espionarIframe();
    doWidget(carrinho());
    await esperar();
    expect(iframe.mensagens).toEqual([]);
    expect(chamadas.some((c) => c.url.includes("cart/add"))).toBe(false);
  });

  it("fechar remove o iframe e devolve a rolagem", async () => {
    await abrir();
    espionarIframe();
    expect(document.documentElement.style.overflow).toBe("hidden");
    doWidget({ tone: 1, tipo: "fechar" });
    expect(iframeDoWidget()).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("sem pronto em 8 s, fecha sozinho", async () => {
    await abrir();
    vi.useFakeTimers();
    // O timer foi armado antes dos timers falsos: reabre com eles.
    espionarIframe();
    doWidget({ tone: 1, tipo: "fechar" });
    botaoNaPagina()!.click();
    vi.advanceTimersByTime(ESPERA_PRONTO_MS);
    expect(iframeDoWidget()).toBeNull();
  });

  it("recomendacao vira tone:recomendacao na página", async () => {
    await abrirPronto();
    doWidget({ tone: 1, tipo: "recomendacao", recomendacao: REC, linha: LINHA, tom: "t1" });
    const ev = dataLayer().find((e) => e.event === "tone:recomendacao") as unknown as { tone: unknown };
    expect(ev.tone).toEqual({ linha: LINHA, recomendacao: REC, tom: "t1", grupo: "tone" });
  });

  it("carrinho: /cart/add.js com _tone_rec, /cart/update.js com _tone_vid e _tone_rec, e responde ok", async () => {
    const { chamadas, iframe } = await abrirPronto();
    doWidget(carrinho());
    await esperar();
    await esperar();
    expect(chamadas.find((c) => c.url === "/cart/add.js")?.corpo).toEqual({
      items: [{ id: 4002, quantity: 1, properties: { _tone_rec: REC } }],
    });
    expect(chamadas.filter((c) => c.url === "/cart/update.js").at(-1)?.corpo).toEqual({
      attributes: { _tone_vid: "visitante-fixo-1", _tone_rec: REC },
    });
    expect(iframe.mensagens).toEqual([{ tone: 1, tipo: "carrinho_resultado", pedido: "p1", ok: true }]);
    expect(dataLayer().map((e) => e.event)).toContain("tone:carrinho");
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel", "widget_aberto", "carrinho"]);
  });

  it("usa Shopify.routes.root (loja com idioma no caminho)", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1" });
    (window as unknown as { Shopify: unknown }).Shopify = { routes: { root: "/en" } };
    await iniciar(config({ controle_pct: 0 }));
    expect(chamadas.some((c) => c.url === "/en/cart/update.js")).toBe(true);
    delete (window as unknown as { Shopify?: unknown }).Shopify;
  });

  it("carrinho esgotado (422) responde sem_estoque", async () => {
    const { iframe } = await abrirPronto({ carrinho: { add: 422, update: 200 } });
    doWidget(carrinho({ pedido: "p2" }));
    await esperar();
    expect(iframe.mensagens).toEqual([
      { tone: 1, tipo: "carrinho_resultado", pedido: "p2", ok: false, erro: "sem_estoque" },
    ]);
  });

  it("item adicionado com falha só nos atributos ainda é ok (não duplica numa nova tentativa)", async () => {
    const { iframe } = await abrirPronto({ carrinho: { add: 200, update: 500 } });
    doWidget(carrinho());
    await esperar();
    await esperar();
    expect(iframe.mensagens).toEqual([{ tone: 1, tipo: "carrinho_resultado", pedido: "p1", ok: true }]);
  });

  it("pedido de carrinho com campos fora da forma responde falha sem chamar a Shopify", async () => {
    const { chamadas, iframe } = await abrirPronto();
    for (const extra of [{ recomendacao: "x" }, { quantidade: 0 }, { quantidade: 1.5 }, { variante: "a b" }]) {
      doWidget(carrinho(extra));
    }
    await esperar();
    expect(iframe.mensagens).toHaveLength(4);
    expect(iframe.mensagens.every((m) => (m as { ok: boolean }).ok === false)).toBe(true);
    expect(chamadas.some((c) => c.url.includes("cart/add"))).toBe(false);
  });
});

describe("_tone_vid no carrinho", () => {
  it("uma vez por carrinho: grava de novo quando o cookie cart muda", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    // Só o valor que a página lê; sem mexer no jar de cookies do happy-dom.
    const cookie = (valor: string) => Object.defineProperty(document, "cookie", { configurable: true, value: valor });
    cookie("cart=c1");
    await iniciar(config({ controle_pct: 0 }));
    delete (window as unknown as { tone?: unknown }).tone;
    await iniciar(config({ controle_pct: 0 }));
    expect(chamadas.filter((c) => c.url === "/cart/update.js")).toHaveLength(1);
    cookie("_ga=1; cart=c2");
    delete (window as unknown as { tone?: unknown }).tone;
    await iniciar(config({ controle_pct: 0 }));
    expect(chamadas.filter((c) => c.url === "/cart/update.js")).toHaveLength(2);
    delete (document as unknown as { cookie?: string }).cookie;
  });
});

describe("window.tone.ordered", () => {
  it("manda o Pedido para a API no formato do contrato e avisa a página", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", meta: { page: { pageType: "thank_you" } } });
    await iniciar(config());
    const tone = (window as unknown as { tone: { ordered(p: unknown): Promise<boolean> } }).tone;
    const ok = await tone.ordered({
      orderId: 1001,
      items: [
        { variantId: 4002, qty: 1, price: 89.9 },
        { sku: "BM-230", qty: 2, price: 10 },
      ],
      currency: "brl",
      total: 109.9,
    });
    expect(ok).toBe(true);
    const pedido = chamadas.find((c) => c.url.endsWith("/pedidos"));
    expect(pedido?.url).toBe("https://api.tone.test/v1/lojas/marca/pedidos");
    expect(pedido?.corpo).toEqual({
      visitante: "visitante-fixo-1",
      pedido: "1001",
      itens: [
        { variante: "4002", qtd: 1, preco: 89.9 },
        { sku: "BM-230", qtd: 2, preco: 10 },
      ],
      moeda: "BRL",
      total: 109.9,
    });
    expect(dataLayer().map((e) => e.event)).toContain("tone:pedido");
  });

  it("entrada inválida devolve false sem chamar a API", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", meta: { page: { pageType: "thank_you" } } });
    await iniciar(config());
    const tone = (window as unknown as { tone: { ordered(p: unknown): Promise<boolean> } }).tone;
    expect(await tone.ordered({ orderId: 1, items: [{ qty: 1, price: 1 }] })).toBe(false);
    expect(await tone.ordered(null)).toBe(false);
    expect(chamadas).toEqual([]);
  });

  it("tone.q.push depois do script carregar também funciona (snippet atrasado não quebra a página)", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", meta: { page: { pageType: "thank_you" } } });
    await iniciar(config());
    const w = window as unknown as { tone: { q: { push(c: unknown[]): void } } };
    expect(() => w.tone.q.push(["ordered", { orderId: "B2", items: [{ sku: "X", qty: 1, price: 5 }] }])).not.toThrow();
    expect(() => w.tone.q.push(["desconhecido"])).not.toThrow();
    await esperar();
    expect(chamadas.filter((c) => c.url.endsWith("/pedidos"))).toHaveLength(1);
  });

  it("executa chamadas enfileiradas antes do script carregar", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", meta: { page: { pageType: "thank_you" } } });
    (window as unknown as { tone: unknown }).tone = {
      q: [["ordered", { orderId: "A1", items: [{ sku: "X", qty: 1, price: 5 }] }]],
    };
    await iniciar(config());
    await esperar();
    expect(chamadas.filter((c) => c.url.endsWith("/pedidos"))).toHaveLength(1);
  });
});
