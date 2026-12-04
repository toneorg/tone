import { sortearGrupo } from "@tone/engine/sorteio";
import { afterEach, describe, expect, it, vi } from "vitest";
import { iniciar } from "../src/iniciar.ts";
import { PRAZO_MS } from "../src/rede.ts";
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
  PDP,
  REC,
  seloNaPagina,
  tomDoSelo,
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

describe("Grupo de controle (a API decide, ADR 0006)", () => {
  const grupoNaJanela = () => (window as unknown as { tone: { grupo: string; visitante: string } }).tone.grupo;
  const naApi = (grupo: "tone" | "controle", selo: unknown = null) => ({ status: 200, corpo: { grupo, selo } });

  it("fora da PDP, sem resposta guardada, rotula com o sorteio local (uuid da Loja, como a API)", async () => {
    const visitante = visitanteNoGrupo("controle", 50);
    montarPagina({ visitante, meta: { page: { pageType: "home" } } });
    await iniciar(config({ controle_pct: 50 }));
    const tone = (window as unknown as { tone: { grupo: string; visitante: string } }).tone;
    expect(tone.visitante).toBe(visitante);
    expect(tone.grupo).toBe(sortearGrupo(visitante, LOJA_ID, 50));
    expect(tone.grupo).toBe("controle");
  });

  it("na PDP, o grupo gravado na API vence o sorteio local e fica guardado para as outras páginas", async () => {
    // O sorteio local com 50% diria "controle"; a API gravou "tone" antes do % mudar.
    const visitante = visitanteNoGrupo("controle", 50);
    const chamadas = montarPagina({ visitante, respostaVisitante: naApi("tone") });
    await iniciar(config({ controle_pct: 50 }));
    expect(chamadas.find((c) => c.url.includes("/visitante?"))?.url).toBe(
      `https://api.tone.test/v1/lojas/marca/visitante?id=9001&visitante=${visitante}`,
    );
    expect(grupoNaJanela()).toBe("tone");
    expect(botaoNaPagina()).toBeTruthy();

    // Página seguinte, fora da PDP: rotula com o grupo da API, não com o sorteio local.
    delete (window as unknown as { tone?: unknown }).tone;
    (window as unknown as { ShopifyAnalytics: unknown }).ShopifyAnalytics = { meta: { page: { pageType: "home" } } };
    await iniciar(config({ controle_pct: 50 }));
    expect(grupoNaJanela()).toBe("tone");
  });

  it("e ao contrário: sorteio local diz tone, a API diz controle, nada aparece", async () => {
    const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0), respostaVisitante: naApi("controle") });
    await iniciar(config({ controle_pct: 0 }));
    await esperar();
    expect(botaoNaPagina()).toBeFalsy();
    expect(seloNaPagina()).toBeNull();
    expect(grupoNaJanela()).toBe("controle");
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel"]);
  });

  it("Grupo de controle não vê o Botão nem o Selo, mas registra botao_elegivel e marca o carrinho", async () => {
    const chamadas = montarPagina({
      visitante: visitanteNoGrupo("controle"),
      respostaVisitante: naApi("controle", { tons: [tomDoSelo("230")] }),
    });
    await iniciar(config());
    await esperar();
    expect(botaoNaPagina()).toBeFalsy();
    expect(seloNaPagina()).toBeNull();
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel"]);
    expect(chamadas.find((c) => c.url === "/cart/update.js")?.corpo).toEqual({
      attributes: { _tone_vid: (window as unknown as { tone: { visitante: string } }).tone.visitante },
    });
    expect(dataLayer().map((e) => e.event)).not.toContain("tone:botao_visto");
  });

  it("sem resposta da API sobre o grupo (erro ou forma errada), nada aparece, mesmo com o sorteio local tone", async () => {
    for (const respostaVisitante of [{ status: 500 }, { status: 200, corpo: { grupo: "talvez" } }]) {
      const chamadas = montarPagina({ visitante: visitanteNoGrupo("tone", 0), respostaVisitante });
      await iniciar(config({ controle_pct: 0 }));
      expect(botaoNaPagina()).toBeFalsy();
      expect(seloNaPagina()).toBeNull();
      descarregar();
      expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel"]);
    }
  });

  it("gera e guarda um id de Visitante válido quando não há um", async () => {
    montarPagina({ visitante: "" });
    localStorage.clear();
    await iniciar(config({ controle_pct: 0 }));
    const id = localStorage.getItem("tone_vid");
    expect(id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});

describe("Selo inline (#18)", () => {
  const comSelo = (...tons: ReturnType<typeof tomDoSelo>[]) => ({
    status: 200,
    corpo: { grupo: "tone", selo: { tons } },
  });
  const PDP_COM_SELO = PDP.replace(
    "<div data-tone-botao",
    '<div data-tone-selo style="min-height:44px"></div>\n  <div data-tone-botao',
  );

  it("com Perfil, mostra 'Seu tom nesta base: {Tom}' no espaço reservado, sem mudar o tamanho dele (CLS zero)", async () => {
    montarPagina({
      visitante: "visitante-fixo-1",
      html: PDP_COM_SELO,
      respostaVisitante: comSelo(tomDoSelo("230", "Bege")),
    });
    const espaco = document.querySelector<HTMLElement>("[data-tone-selo]")!;
    const antes = espaco.getAttribute("style");
    await iniciar(config({ controle_pct: 0 }));
    const selo = seloNaPagina();
    expect(selo?.textContent).toBe("Seu tom nesta base: 230 Bege");
    expect(selo?.getAttribute("aria-haspopup")).toBe("dialog");
    expect(espaco.contains(document.querySelector("[data-tone-selo-host]"))).toBe(true);
    expect(espaco.getAttribute("style")).toBe(antes);
    expect(botaoNaPagina()).toBeTruthy();
  });

  it("pelo Quiz mostra os dois Tons; o texto vem do tema quando a Loja troca", async () => {
    montarPagina({ visitante: "visitante-fixo-1", respostaVisitante: comSelo(tomDoSelo("230"), tomDoSelo("240")) });
    const tema = { ...config().tema, textos: { selo: "Seu tom aqui:" } };
    await iniciar(config({ controle_pct: 0, tema }));
    expect(seloNaPagina()?.textContent).toBe("Seu tom aqui: 230 ou 240");
  });

  it("sem espaço reservado, entra logo depois do Botão", async () => {
    montarPagina({ visitante: "visitante-fixo-1", respostaVisitante: comSelo(tomDoSelo("230")) });
    await iniciar(config({ controle_pct: 0 }));
    const hostBotao = document.querySelector("[data-tone-host]");
    expect(hostBotao?.nextElementSibling?.hasAttribute("data-tone-selo-host")).toBe(true);
  });

  it("sem Perfil (selo nulo), não aparece e o espaço fica vazio", async () => {
    montarPagina({ visitante: "visitante-fixo-1", html: PDP_COM_SELO });
    await iniciar(config({ controle_pct: 0 }));
    expect(seloNaPagina()).toBeNull();
    expect(document.querySelector("[data-tone-selo]")?.childElementCount).toBe(0);
  });

  it("API sem resposta em 2 s: nem Botão nem Selo", async () => {
    vi.useFakeTimers();
    montarPagina({
      visitante: "visitante-fixo-1",
      respostaProduto: "pendurar",
      respostaVisitante: comSelo(tomDoSelo("230")),
    });
    const pronto = iniciar(config({ controle_pct: 0 }));
    await vi.advanceTimersByTimeAsync(PRAZO_MS);
    await pronto;
    expect(botaoNaPagina()).toBeFalsy();
    expect(seloNaPagina()).toBeNull();
  });

  it("selo_visto quando entra na tela; o clique abre o Widget no resultado", async () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        cb: (e: { isIntersecting: boolean }[]) => void;
        constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
          this.cb = cb;
        }
        observe() {
          this.cb([{ isIntersecting: true }]);
        }
        disconnect() {}
      },
    );
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", respostaVisitante: comSelo(tomDoSelo("230")) });
    await iniciar(config({ controle_pct: 0 }));
    seloNaPagina()!.click();
    const iframe = espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" });
    expect(iframe.mensagens).toEqual([
      {
        tone: 1,
        tipo: "iniciar",
        tema: config().tema,
        abrir_em: "resultado",
        produto: { nome: expect.any(String), imagem: null },
      },
    ]);
    descarregar();
    expect(eventosEnviados(chamadas)).toEqual(["botao_elegivel", "botao_visto", "selo_visto", "widget_aberto"]);
  });

  it("depois de uma Recomendação no Widget, ao fechar, o Selo é pedido de novo e aparece", async () => {
    let selo: unknown = null;
    const chamadas = montarPagina({
      visitante: "visitante-fixo-1",
      respostaVisitante: () => ({ status: 200, corpo: { grupo: "tone", selo } }),
    });
    await iniciar(config({ controle_pct: 0 }));
    expect(seloNaPagina()).toBeNull();
    botaoNaPagina()!.click();
    espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" });
    selo = { tons: [tomDoSelo("240")] };
    doWidget({ tone: 1, tipo: "recomendacao", recomendacao: REC, linha: LINHA, tom: "t1" });
    doWidget({ tone: 1, tipo: "fechar" });
    await esperar();
    await esperar();
    expect(chamadas.filter((c) => c.url.includes("/visitante?"))).toHaveLength(2);
    expect(seloNaPagina()?.textContent).toBe("Seu tom nesta base: 240");
  });

  it("perfil_apagado esconde o Selo, esquece o grupo guardado e não pede o Selo de novo", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1", respostaVisitante: comSelo(tomDoSelo("230")) });
    await iniciar(config({ controle_pct: 0 }));
    expect(localStorage.getItem("tone_grupo")).toBe(`${LOJA_ID} visitante-fixo-1 tone`);
    seloNaPagina()!.click();
    espionarIframe();
    doWidget({ tone: 1, tipo: "pronto" });
    doWidget({ tone: 1, tipo: "recomendacao", recomendacao: REC, linha: LINHA });
    doWidget({ tone: 1, tipo: "perfil_apagado" });
    expect(seloNaPagina()).toBeNull();
    expect(localStorage.getItem("tone_grupo")).toBeNull();
    expect(localStorage.getItem("tone_vid")).toBe("visitante-fixo-1");
    doWidget({ tone: 1, tipo: "fechar" });
    await esperar();
    expect(chamadas.filter((c) => c.url.includes("/visitante?"))).toHaveLength(1);
    expect(seloNaPagina()).toBeNull();
  });

  it("Selo com forma errada da API não aparece, mas o Botão sim", async () => {
    montarPagina({
      visitante: "visitante-fixo-1",
      respostaVisitante: { status: 200, corpo: { grupo: "tone", selo: { tons: [{}] } } },
    });
    await iniciar(config({ controle_pct: 0 }));
    expect(seloNaPagina()).toBeNull();
    expect(botaoNaPagina()).toBeTruthy();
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
    expect(chamadas.find((c) => c.url.includes("/produto?"))?.url).toBe(
      "https://api.tone.test/v1/lojas/marca/produto?id=9001",
    );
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

  it("fonte do Google: a folha vem da API, uma vez, e vai na frente da fonte da página", async () => {
    montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    document.body.style.fontFamily = "Georgia, serif";
    await iniciar(
      config({
        controle_pct: 0,
        tema: {
          cor_primaria: "#aa0000",
          cor_texto_primaria: "#000",
          fonte: "Inter, sans-serif",
          fonte_google: "Playfair Display",
          raio_px: 4,
          textos: {},
        },
      }),
    );
    const links = document.querySelectorAll<HTMLLinkElement>("link[data-tone-fonte]");
    expect(links).toHaveLength(1);
    expect(links[0]?.href).toBe("https://api.tone.test/fontes/css?familia=Playfair%20Display");
    const host = document.querySelector<HTMLElement>("[data-tone-host]")!;
    // Sem "inherit" na lista (invalidaria a font-family inteira): a reserva é a fonte do corpo da página.
    expect(host.style.getPropertyValue("--f")).toBe('"Playfair Display", Inter, sans-serif, Georgia, serif');
  });

  it("sem fonte do Google, nenhuma folha entra na página", async () => {
    montarPagina({ visitante: visitanteNoGrupo("tone", 0) });
    await iniciar(config({ controle_pct: 0 }));
    expect(botaoNaPagina()).toBeTruthy();
    expect(document.querySelector("link[data-tone-fonte]")).toBeNull();
    // Nem "inherit": dentro do atalho `font` do Botão ele invalidaria tudo (cairia no Times).
    const host = document.querySelector<HTMLElement>("[data-tone-host]")!;
    expect(host.style.getPropertyValue("--f")).not.toBe("inherit");
    expect(host.style.getPropertyValue("--f")).not.toBe("");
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

  it("fora da PDP só pergunta pela Pergunta de acerto, e publica window.tone", async () => {
    const visitante = visitanteNoGrupo("tone", 0);
    const chamadas = montarPagina({ visitante, meta: { page: { pageType: "home" } } });
    await iniciar(config({ controle_pct: 0 }));
    expect(chamadas.map((c) => c.url)).toEqual([
      `https://api.tone.test/v1/lojas/marca/acerto/pendente?visitante=${visitante}`,
    ]);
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
    expect(iframe.mensagens).toEqual([
      {
        tone: 1,
        tipo: "iniciar",
        tema: config().tema,
        abrir_em: "inicio",
        produto: { nome: expect.any(String), imagem: null },
      },
    ]);
    expect(iframe.origens).toEqual(["https://widget.tone.test"]);
  });

  it("prefere o customer.id que o app embed expõe em window.toneShopify", async () => {
    const w = window as unknown as {
      ShopifyAnalytics: { meta: { page: Record<string, unknown> } };
      toneShopify?: { cliente: string };
    };
    montarPagina({ visitante: "visitante-fixo-2" });
    w.ShopifyAnalytics.meta.page.customerId = 777;
    w.toneShopify = { cliente: "888" };
    try {
      await iniciar(config({ controle_pct: 0 }));
      botaoNaPagina()!.click();
      expect(new URL(iframeDoWidget()!.src).searchParams.get("cliente")).toBe("888");
    } finally {
      delete w.toneShopify;
    }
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

  it("ao fechar, o foco volta ao Botão dentro do shadow DOM (WCAG 2.4.3)", async () => {
    montarPagina({ visitante: "visitante-fixo-1" });
    await iniciar(config({ controle_pct: 0 }));
    const botao = botaoNaPagina()!;
    botao.focus();
    botao.click();
    espionarIframe();
    doWidget({ tone: 1, tipo: "fechar" });
    const host = document.querySelector("[data-tone-host]")!;
    expect(host.shadowRoot!.activeElement).toBe(botao);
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
    expect(chamadas.filter((c) => c.url.endsWith("/pedidos"))).toEqual([]);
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
