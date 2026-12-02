import { describe, expect, it } from "vitest";
import { origemPermitida } from "../src/seguranca/cors.ts";
import { assinarCorpo, corpoAssinado } from "../src/seguranca/hmac.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";

describe("origemPermitida", () => {
  const dominios = ["loja-a.com.br", "WWW.Loja-A.com.br"];

  it("aceita HTTPS num domínio da Loja, sem diferenciar maiúsculas", () => {
    expect(origemPermitida("https://loja-a.com.br", dominios, [])).toBe(true);
    expect(origemPermitida("https://www.loja-a.com.br", dominios, [])).toBe(true);
  });

  it("recusa HTTP, outra porta, subdomínio não listado e lixo", () => {
    expect(origemPermitida("http://loja-a.com.br", dominios, [])).toBe(false);
    expect(origemPermitida("https://loja-a.com.br:8443", dominios, [])).toBe(false);
    expect(origemPermitida("https://loja.loja-a.com.br", dominios, [])).toBe(false);
    expect(origemPermitida("https://loja-a.com.br.evil.com", dominios, [])).toBe(false);
    expect(origemPermitida("null", dominios, [])).toBe(false);
  });

  it("aceita as origens da própria tone para qualquer Loja", () => {
    expect(origemPermitida("http://localhost:5173", [], ["http://localhost:5173"])).toBe(true);
    expect(origemPermitida("http://localhost:5174", [], ["http://localhost:5173"])).toBe(false);
  });
});

describe("LimiteDeRequisicoes", () => {
  it("conta por chave numa janela fixa e libera quando ela acaba", () => {
    let t = 0;
    const limite = new LimiteDeRequisicoes(2, 1000, () => t);
    expect([limite.contar("a"), limite.contar("a"), limite.contar("a")]).toEqual([true, true, false]);
    expect(limite.contar("b")).toBe(true);
    t = 400;
    expect(limite.segundosAteLiberar("a")).toBe(1);
    t = 1000;
    expect(limite.contar("a")).toBe(true);
  });

  it("não guarda mais chaves que o teto, mesmo sob muitas chaves novas", () => {
    let t = 0;
    const limite = new LimiteDeRequisicoes(5, 1000, () => t, 3);
    for (const chave of ["a", "b", "c", "d", "e"]) limite.contar(chave);
    expect(limite.chaves).toBeLessThanOrEqual(3);
    t = 2000;
    limite.contar("f");
    expect(limite.chaves).toBe(1);
  });
});

describe("HMAC dos webhooks", () => {
  it("confere a assinatura do corpo cru", () => {
    const corpo = '{"id":1}';
    const assinatura = assinarCorpo(corpo, "segredo");
    expect(corpoAssinado(corpo, assinatura, "segredo")).toBe(true);
    expect(corpoAssinado(`${corpo} `, assinatura, "segredo")).toBe(false);
    expect(corpoAssinado(corpo, assinatura, "outro")).toBe(false);
    expect(corpoAssinado(corpo, undefined, "segredo")).toBe(false);
    expect(corpoAssinado(corpo, "curta", "segredo")).toBe(false);
  });
});
