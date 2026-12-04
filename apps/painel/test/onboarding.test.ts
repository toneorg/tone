// Visão geral da Loja: os passos do Onboarding saem do catálogo e da instalação, e o próximo passo
// aponta para a seção onde ele acontece.
import type { RespostaConfigDaLoja, RespostaInstalacao } from "@tone/contracts";
import { describe, expect, it } from "vitest";
import { passosDaLojista, passosDoAdmin } from "../src/lib/onboarding.ts";

const instalacao = (mudar: Partial<RespostaInstalacao> = {}): RespostaInstalacao => ({
  status: "onboarding",
  plataforma: "shopify",
  url_loader: "https://api.tone.test/l/vizzela.js",
  shopify: null,
  ultimo_carregamento: null,
  produtos: { com_botao: 0, sem_linha: 0 },
  linhas: [],
  ...mudar,
});

const catalogo = (mudar: Partial<RespostaConfigDaLoja["catalogo"]> = {}) => ({
  catalogo: {
    linhas: 0,
    linhas_ativas: 0,
    tons: 0,
    tons_com_cor: 0,
    produtos: 0,
    produtos_no_ar: 0,
    variantes: 0,
    variantes_mapeadas: 0,
    ...mudar,
  },
});

describe("passos do Admin tone", () => {
  it("Loja nova: nada feito, o primeiro passo leva ao Catálogo", () => {
    const passos = passosDoAdmin("vizzela", catalogo(), instalacao());
    expect(passos.map((p) => p.feito)).toEqual([false, false, false, false, false, false]);
    expect(passos[0]?.acao?.href).toBe("/vizzela/catalogo");
    expect(passos[2]?.acao?.href).toBe("/admin/curadoria/lojas/vizzela");
    expect(passos[5]?.acao?.href).toBe("/vizzela/configuracao");
  });

  it("catálogo pronto, app instalado e Ativa: tudo feito", () => {
    const passos = passosDoAdmin(
      "vizzela",
      catalogo({
        linhas: 2,
        linhas_ativas: 1,
        tons: 30,
        tons_com_cor: 30,
        produtos: 2,
        produtos_no_ar: 1,
        variantes: 30,
        variantes_mapeadas: 30,
      }),
      instalacao({
        status: "ativa",
        shopify: {
          shop: "vizzela.myshopify.com",
          instalado_em: "2026-12-01T12:00:00.000Z",
          desinstalado_em: null,
          reautorizar: false,
        },
      }),
    );
    expect(passos.every((p) => p.feito)).toBe(true);
  });

  it("Variantes sem Tom e Tons sem cor contam como falta", () => {
    const passos = passosDoAdmin(
      "vizzela",
      catalogo({ produtos: 1, tons: 10, tons_com_cor: 9, variantes: 10, variantes_mapeadas: 8 }),
      instalacao(),
    );
    expect(passos[1]).toMatchObject({ feito: false, detalhe: "8 de 10 Variantes com Tom." });
    expect(passos[2]).toMatchObject({ feito: false, detalhe: "9 de 10 Tons com Cor de referência." });
  });
});

describe("passos da Lojista", () => {
  it("Shopify pedindo nova autorização: o passo da instalação falta e leva à aba Instalação", () => {
    const [app] = passosDaLojista(
      "vizzela",
      instalacao({
        shopify: {
          shop: "vizzela.myshopify.com",
          instalado_em: "2026-12-01T12:00:00.000Z",
          desinstalado_em: null,
          reautorizar: true,
        },
      }),
    );
    expect(app).toMatchObject({ feito: false, titulo: "Renovar a autorização do app" });
    expect(app?.acao?.href).toBe("/vizzela/aparencia?aba=instalacao");
  });

  it("fora da Shopify, o script conta como instalado no primeiro carregamento", () => {
    const passos = passosDaLojista(
      "vizzela",
      instalacao({ plataforma: "vtex", ultimo_carregamento: "2026-12-02T10:00:00.000Z" }),
    );
    expect(passos[0]).toMatchObject({ feito: true, titulo: "Script da tone no tema da loja" });
    expect(passos[2]?.feito).toBe(true);
  });

  it("a Lojista não recebe atalho para seções do Admin tone", () => {
    const hrefs = passosDaLojista("vizzela", instalacao()).map((p) => p.acao?.href ?? "");
    expect(hrefs.some((h) => h.includes("catalogo") || h.includes("configuracao") || h.includes("admin"))).toBe(false);
  });
});
