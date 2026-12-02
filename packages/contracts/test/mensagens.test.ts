import { describe, expect, it } from "vitest";
import { ehMensagemDoLoader, ehMensagemDoWidget } from "../src/mensagens.ts";

describe("protocolo loader ↔ Widget", () => {
  it("aceita só mensagens com o marcador e um tipo do lado certo", () => {
    expect(ehMensagemDoWidget({ tone: 1, tipo: "pronto" })).toBe(true);
    expect(ehMensagemDoWidget({ tone: 1, tipo: "iniciar" })).toBe(false);
    expect(ehMensagemDoLoader({ tone: 1, tipo: "carrinho_resultado", pedido: "p", ok: true })).toBe(true);
    expect(ehMensagemDoLoader({ tone: 1, tipo: "pronto" })).toBe(false);
  });

  it("recusa mensagens de terceiros na mesma página", () => {
    for (const dado of [null, "pronto", { tipo: "pronto" }, { tone: 2, tipo: "pronto" }, { tone: 1 }]) {
      expect(ehMensagemDoWidget(dado)).toBe(false);
      expect(ehMensagemDoLoader(dado)).toBe(false);
    }
  });
});
