import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarPonte, type JanelaDaPonte, PRAZO_CARRINHO_MS, PRAZO_INICIAR_MS } from "../src/ponte.ts";

const LOJA = "https://loja.exemplo";
const TEMA = { cor_primaria: "#c33", cor_texto_primaria: "#fff", fonte: null, raio_px: 8, textos: {} };

function janelaFalsa(opcoes: { ancestrais?: string[]; referrer?: string } = {}) {
  const enviadas: { m: Record<string, unknown>; origem: string }[] = [];
  let ouvinte: ((e: MessageEvent) => void) | null = null;
  const parent = {
    postMessage: (m: unknown, origem: string) => enviadas.push({ m: m as Record<string, unknown>, origem }),
  };
  const janela: JanelaDaPonte = {
    parent,
    location: { ancestorOrigins: opcoes.ancestrais ? Object.assign([...opcoes.ancestrais]) : undefined },
    document: { referrer: opcoes.referrer ?? "" },
    addEventListener: (_t, fn) => {
      ouvinte = fn;
    },
  };
  const receber = (data: unknown, origem = LOJA, source: unknown = parent) =>
    ouvinte?.({ data, origin: origem, source } as MessageEvent);
  return { janela, enviadas, receber };
}

describe("ponte com o loader", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("manda `pronto` para a origem da Loja e resolve com o `iniciar`", async () => {
    const { janela, enviadas, receber } = janelaFalsa({ ancestrais: [LOJA] });
    const ponte = criarPonte(janela, true);
    const inicio = ponte.iniciar();
    expect(enviadas).toEqual([{ m: { tone: 1, tipo: "pronto" }, origem: LOJA }]);
    receber({ tone: 1, tipo: "iniciar", tema: TEMA, abrir_em: "resultado" });
    await expect(inicio).resolves.toEqual({ tema: TEMA, abrir_em: "resultado" });
  });

  it("ignora mensagem de outra origem, de outra janela ou sem o marcador", async () => {
    const { janela, receber } = janelaFalsa({ referrer: `${LOJA}/products/base` });
    const ponte = criarPonte(janela, true);
    const inicio = ponte.iniciar();
    receber({ tone: 1, tipo: "iniciar", tema: TEMA, abrir_em: "inicio" }, "https://intrusa.exemplo");
    receber({ tone: 1, tipo: "iniciar", tema: TEMA, abrir_em: "inicio" }, LOJA, {});
    receber({ tipo: "iniciar", tema: TEMA, abrir_em: "inicio" });
    vi.advanceTimersByTime(PRAZO_INICIAR_MS);
    await expect(inicio).resolves.toBeNull();
  });

  it("sem origem conhecida, `pronto` vai para qualquer uma e a origem do `iniciar` fica valendo", async () => {
    const { janela, enviadas, receber } = janelaFalsa();
    const ponte = criarPonte(janela, true);
    const inicio = ponte.iniciar();
    expect(enviadas[0]?.origem).toBe("*");
    receber({ tone: 1, tipo: "iniciar", tema: TEMA, abrir_em: "inicio" });
    await inicio;
    ponte.avisar({ tipo: "fechar" });
    expect(enviadas[1]).toEqual({ m: { tone: 1, tipo: "fechar" }, origem: LOJA });
  });

  it("casa `carrinho_resultado` pelo `pedido` e traduz o erro", async () => {
    const { janela, enviadas, receber } = janelaFalsa({ ancestrais: [LOJA] });
    const ponte = criarPonte(janela, true);
    const r = ponte.carrinho({ variante: "4455", recomendacao: "rec-1" });
    const pedido = enviadas[0]?.m;
    expect(pedido).toMatchObject({ tone: 1, tipo: "carrinho", variante: "4455", recomendacao: "rec-1", quantidade: 1 });
    receber({ tone: 1, tipo: "carrinho_resultado", pedido: "outro", ok: true });
    receber({ tone: 1, tipo: "carrinho_resultado", pedido: pedido?.pedido, ok: false, erro: "sem_estoque" });
    await expect(r).resolves.toEqual({ ok: false, erro: "sem_estoque" });
  });

  it("sem resposta do loader no prazo, o carrinho falha", async () => {
    const { janela } = janelaFalsa({ ancestrais: [LOJA] });
    const r = criarPonte(janela, true).carrinho({ variante: "1", recomendacao: "r" });
    vi.advanceTimersByTime(PRAZO_CARRINHO_MS);
    await expect(r).resolves.toEqual({ ok: false, erro: "falha" });
  });

  it("fora de um iframe não manda nada e abre na hora", async () => {
    const { janela, enviadas } = janelaFalsa();
    const ponte = criarPonte(janela, false);
    await expect(ponte.iniciar()).resolves.toBeNull();
    ponte.avisar({ tipo: "fechar" });
    expect(enviadas).toEqual([]);
  });
});
