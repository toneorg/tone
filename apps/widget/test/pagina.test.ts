// Config da página posta pela API no `index.html` (issue #19).
import { describe, expect, it } from "vitest";
import { lerConfigDaPagina } from "../src/pagina.ts";

const PADRAO = "https://tone-api.fly.dev";
const ERROS = {
  dsn: "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7",
  amostra: 0.1,
  versao: "abc",
  ambiente: "production",
};

const doc = (conteudo: string | null) =>
  ({
    querySelector: () => (conteudo === null ? null : { getAttribute: () => conteudo }),
  }) as unknown as Document;

describe("lerConfigDaPagina", () => {
  it("sem meta (vite dev), usa a API padrão e deixa os erros desligados", () => {
    expect(lerConfigDaPagina(doc(null), PADRAO)).toEqual({ api: PADRAO });
  });

  it("lê a API e os erros postos pela API", () => {
    const config = { api: "https://cdn.heytone.app", erros: ERROS };
    expect(lerConfigDaPagina(doc(JSON.stringify(config)), PADRAO)).toEqual(config);
  });

  it("ignora o que vem fora da forma", () => {
    expect(lerConfigDaPagina(doc("{quebrado"), PADRAO)).toEqual({ api: PADRAO });
    expect(lerConfigDaPagina(doc(JSON.stringify({ api: "javascript:x", erros: { dsn: 1 } })), PADRAO)).toEqual({
      api: PADRAO,
    });
  });
});
