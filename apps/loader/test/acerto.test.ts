// O cartão da Pergunta de acerto (issue #25): aparece só com 200, conta a exibição uma vez, responde
// com um toque, fecha pelo X ou Esc e some com erro, prazo ou Grupo de controle.

import { IdCliente, OPCOES_DE_ACERTO } from "@tone/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AGRADECIMENTO_MS, ORDEM_DO_CARTAO } from "../src/acerto.ts";
import { iniciar } from "../src/iniciar.ts";
import { PRAZO_MS } from "../src/rede.ts";
import { CLIENTE } from "../src/validar.ts";
import {
  acertoPendente,
  cartaoDeAcerto,
  config,
  esperar,
  ITEM_ACERTO,
  LOJA_ID,
  montarPagina,
  seloNaPagina,
  tomDoSelo,
  visitanteNoGrupo,
} from "./ambiente.ts";

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (window as unknown as { toneShopify?: unknown }).toneShopify;
});

const HOME = { page: { pageType: "home" } };
const VISITANTE = "visitante-fixo-1";
const URL_PENDENTE = `https://api.tone.test/v1/lojas/marca/acerto/pendente?visitante=${VISITANTE}`;

type Chamadas = ReturnType<typeof montarPagina>;
const acoes = (chamadas: Chamadas) => chamadas.filter((c) => c.url === "https://api.tone.test/v1/lojas/marca/acerto");
const pendentes = (chamadas: Chamadas) => chamadas.filter((c) => c.url.includes("/acerto/pendente?"));
const botao = (nome: string) =>
  [...(cartaoDeAcerto()?.querySelectorAll("button") ?? [])].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent) === nome,
  );

/** Uma página com a Pergunta pendente, o loader já rodado e o cartão na tela. */
async function comCartao(extra: Partial<Parameters<typeof montarPagina>[0]> = {}) {
  const chamadas = montarPagina({ visitante: VISITANTE, meta: HOME, respostaAcerto: acertoPendente(), ...extra });
  await iniciar(config());
  await esperar();
  return chamadas;
}

describe("Cartão da Pergunta de acerto: quando aparece", () => {
  it("com 200, em qualquer página: pergunta pela Linha e o Tom, com o swatch, fixo no canto", async () => {
    const chamadas = await comCartao();
    expect(pendentes(chamadas).map((c) => c.url)).toEqual([URL_PENDENTE]);
    const cartao = cartaoDeAcerto();
    expect(cartao?.querySelector("h2")?.textContent).toBe("Como ficou a Base Matte no tom 230?");
    expect(cartao?.getAttribute("aria-labelledby")).toBe(cartao?.querySelector("h2")?.id);
    const img = cartao?.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://cdn.loja.test/swatch-230.png");
    expect(img?.getAttribute("alt")).toBe("");

    // Sobreposto (position fixed), fora do fluxo da página: não empurra nada (CLS zero).
    const host = document.querySelector<HTMLElement>("[data-tone-acerto-host]");
    expect(host?.parentElement).toBe(document.body);
    expect(host?.style.position).toBe("fixed");
    expect(host?.style.getPropertyValue("--c")).toBe("#123456");
  });

  it("as respostas de um toque na ordem do RF-604, com os Subtons num grupo, e o X", async () => {
    await comCartao();
    const cartao = cartaoDeAcerto();
    const nomes = [...(cartao?.querySelectorAll("button") ?? [])].map(
      (b) => b.getAttribute("aria-label") ?? b.textContent,
    );
    expect(nomes).toEqual([
      "Fechar",
      "Ficou certo",
      "Mais clara que minha pele",
      "Mais escura que minha pele",
      "Subtom estranho",
      "Amarelado",
      "Rosado",
      "Acinzentado",
      "Ainda não usei",
    ]);
    // "Subtom estranho" abre as três respostas no lugar dele, com o foco na primeira.
    const grupo = cartao?.querySelector("fieldset");
    expect(grupo?.hidden).toBe(true);
    expect(grupo?.querySelector("legend")?.textContent).toBe("Que subtom ficou?");
    expect(cartao?.querySelectorAll("fieldset button")).toHaveLength(3);
    const abrir = [...(cartao?.querySelectorAll("button") ?? [])].find((b) => b.textContent === "Subtom estranho");
    abrir?.click();
    expect(grupo?.hidden).toBe(false);
    expect(abrir?.isConnected).toBe(false);
    expect(
      cartao?.ownerDocument && grupo?.getRootNode() instanceof ShadowRoot
        ? (grupo.getRootNode() as ShadowRoot).activeElement?.textContent
        : null,
    ).toBe("Amarelado");
    // Alvos de toque de 44 px e foco visível com a cor da Loja.
    const css =
      document.querySelector("[data-tone-acerto-host]")?.shadowRoot?.querySelector("style")?.textContent ?? "";
    expect(css).toContain("min-height:44px");
    expect(css).toContain("button:focus-visible{outline:2px solid var(--c)");
  });

  it("manda exibida uma vez, com Visitante e item", async () => {
    const chamadas = await comCartao();
    expect(acoes(chamadas).map((c) => c.corpo)).toEqual([{ visitante: VISITANTE, item: ITEM_ACERTO, acao: "exibida" }]);
  });

  it("com a cliente logada, manda o id dela junto", async () => {
    (window as unknown as { toneShopify: unknown }).toneShopify = { cliente: "123456" };
    const chamadas = await comCartao();
    expect(pendentes(chamadas)[0]?.url).toBe(`${URL_PENDENTE}&cliente=123456`);
    expect(acoes(chamadas)[0]?.corpo).toMatchObject({ cliente: "123456" });
  });

  it("sem swatch, pinta a Cor de referência", async () => {
    await comCartao({ respostaAcerto: acertoPendente({ swatch_url: null }) });
    const moldura = cartaoDeAcerto()?.querySelector<HTMLElement>("i");
    expect(moldura?.querySelector("img")).toBeNull();
    expect(moldura?.style.getPropertyValue("--h")).toBe("#c8a080");
  });

  for (const [caso, respostaAcerto] of [
    ["404 (nada pendente)", { status: 404 }],
    ["erro 500", { status: 500 }],
    ["resposta fora da forma", { status: 200, corpo: { item: "x", linha: null } }],
  ] as const) {
    it(`${caso}: nada aparece e nada é enviado`, async () => {
      const chamadas = await comCartao({ respostaAcerto });
      expect(cartaoDeAcerto()).toBeNull();
      expect(acoes(chamadas)).toEqual([]);
    });
  }

  it("API sem resposta em 2 s: nada aparece", async () => {
    vi.useFakeTimers();
    const chamadas = montarPagina({ visitante: VISITANTE, meta: HOME, respostaAcerto: "pendurar" });
    await iniciar(config());
    await vi.advanceTimersByTimeAsync(PRAZO_MS);
    expect(cartaoDeAcerto()).toBeNull();
    expect(acoes(chamadas)).toEqual([]);
  });

  it("Grupo de controle já conhecido (guardado da API): nem pergunta", async () => {
    const visitante = visitanteNoGrupo("tone", 0);
    const chamadas = montarPagina({ visitante, meta: HOME, respostaAcerto: acertoPendente() });
    localStorage.setItem("tone_grupo", `${LOJA_ID} ${visitante} controle`);
    await iniciar(config({ controle_pct: 0 }));
    await esperar();
    expect(pendentes(chamadas)).toEqual([]);
    expect(cartaoDeAcerto()).toBeNull();
  });
});

describe("Cartão da Pergunta de acerto: contrato", () => {
  it("o cartão mostra todas as respostas do contrato, cada uma uma vez, na ordem dele", () => {
    expect(ORDEM_DO_CARTAO.flat()).toEqual(OPCOES_DE_ACERTO);
  });

  it("a regra do id da cliente é a mesma do contrato", () => {
    for (const id of ["123456", "gid://shopify/Customer/1", "a.b-c_d:e", "", "x y", "x".repeat(65), "ç"]) {
      expect(CLIENTE.test(id), id).toBe(IdCliente.safeParse(id).success);
    }
  });
});

describe("Cartão da Pergunta de acerto: o que ela faz", () => {
  it("um toque responde com a opção, agradece e some; não volta nesta página", async () => {
    const chamadas = await comCartao();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    botao("Mais clara que minha pele")?.focus();
    botao("Mais clara que minha pele")?.click();
    await vi.advanceTimersByTimeAsync(0);

    expect(acoes(chamadas).map((c) => c.corpo)).toEqual([
      { visitante: VISITANTE, item: ITEM_ACERTO, acao: "exibida" },
      { visitante: VISITANTE, item: ITEM_ACERTO, acao: "respondida", resposta: "mais_claro" },
    ]);
    const cartao = cartaoDeAcerto();
    expect(cartao?.querySelector("[role=status]")?.textContent).toBe("Obrigado por contar!");
    expect(botao("Ficou certo")).toBeUndefined();
    // O foco não se perde: vai para o X.
    const raiz = document.querySelector("[data-tone-acerto-host]")?.shadowRoot;
    expect(raiz?.activeElement?.getAttribute("aria-label")).toBe("Fechar");

    await vi.advanceTimersByTimeAsync(AGRADECIMENTO_MS);
    expect(cartaoDeAcerto()).toBeNull();
    expect(pendentes(chamadas)).toHaveLength(1);
    expect(acoes(chamadas)).toHaveLength(2);
  });

  it("Subtom e 'ainda não usei' mandam a resposta deles", async () => {
    let chamadas = await comCartao();
    botao("Rosado")?.click();
    expect(acoes(chamadas).at(-1)?.corpo).toMatchObject({ acao: "respondida", resposta: "subtom_rosado" });

    chamadas = await comCartao();
    botao("Ainda não usei")?.click();
    expect(acoes(chamadas).at(-1)?.corpo).toMatchObject({ acao: "respondida", resposta: "ainda_nao_usei" });
    expect(cartaoDeAcerto()?.querySelector("[role=status]")?.textContent).toBe(
      "Combinado, perguntamos de novo mais tarde.",
    );
  });

  it("o X fecha: manda fechada e o cartão sai", async () => {
    const chamadas = await comCartao();
    botao("Fechar")?.click();
    expect(cartaoDeAcerto()).toBeNull();
    expect(acoes(chamadas).map((c) => (c.corpo as { acao: string }).acao)).toEqual(["exibida", "fechada"]);
  });

  it("Esc com o foco no cartão fecha como o X", async () => {
    const chamadas = await comCartao();
    botao("Ficou certo")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(cartaoDeAcerto()).toBeNull();
    expect(acoes(chamadas).at(-1)?.corpo).toMatchObject({ acao: "fechada" });
  });

  it("o Esc do cartão não chega à página da Loja (não fecha um menu dela junto)", async () => {
    await comCartao();
    const daLoja = vi.fn();
    document.addEventListener("keydown", daLoja);
    botao("Ficou certo")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    document.removeEventListener("keydown", daLoja);
    expect(cartaoDeAcerto()).toBeNull();
    expect(daLoja).not.toHaveBeenCalled();
  });

  it("depois de responder, o X só tira o agradecimento (não manda fechada)", async () => {
    const chamadas = await comCartao();
    botao("Ficou certo")?.click();
    botao("Fechar")?.click();
    expect(cartaoDeAcerto()).toBeNull();
    expect(acoes(chamadas).map((c) => (c.corpo as { acao: string }).acao)).toEqual(["exibida", "respondida"]);
  });

  it("na PDP do grupo tone, a resposta aceita pede o Selo de novo (o Perfil mudou)", async () => {
    let tom = "230";
    const chamadas = montarPagina({
      visitante: visitanteNoGrupo("tone", 0),
      respostaAcerto: acertoPendente(),
      respostaVisitante: () => ({ status: 200, corpo: { grupo: "tone", selo: { tons: [tomDoSelo(tom)] } } }),
    });
    await iniciar(config({ controle_pct: 0 }));
    await esperar();
    expect(seloNaPagina()?.textContent).toContain("230");

    tom = "240";
    botao("Mais clara que minha pele")?.click();
    await esperar();
    await esperar();
    expect(chamadas.filter((c) => c.url.includes("/visitante?"))).toHaveLength(2);
    expect(seloNaPagina()?.textContent).toContain("240");
  });

  it("resposta recusada pela API não pede o Selo de novo", async () => {
    const chamadas = montarPagina({
      visitante: visitanteNoGrupo("tone", 0),
      respostaAcerto: acertoPendente(),
      statusAcao: 404,
    });
    await iniciar(config({ controle_pct: 0 }));
    await esperar();
    botao("Ficou certo")?.click();
    await esperar();
    expect(chamadas.filter((c) => c.url.includes("/visitante?"))).toHaveLength(1);
  });
});
