// "Tons e âncoras" (issue #29): textos de contagem e fração, a tela renderizada com dados de fixture
// e os estados vazios, e o cliente da API chamando as duas rotas com a Loja.
import { RespostaAncorasDoPainel, RespostaTonsDoPainel } from "@tone/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  larguraDaBarra,
  maiorDe,
  nomeDoTom,
  textoClientes,
  textoFracao,
  textoPeriodo,
} from "../src/app/(painel)/[loja]/tons-e-ancoras/formato.ts";
import { TonsEAncoras } from "../src/app/(painel)/[loja]/tons-e-ancoras/secoes.tsx";
import { TooltipProvider } from "../src/componentes/ui/tooltip.tsx";
import { criarClienteApi } from "../src/lib/cliente-api.ts";
import { ANCORAS_COM_DADOS, ANCORAS_VAZIO, TONS_COM_DADOS, TONS_VAZIO } from "./fixtures/tons-e-ancoras.ts";

// Os "—" de amostra pequena usam Tooltip, que precisa do provedor (na página, o do layout raiz).
const tela = (tons: RespostaTonsDoPainel, ancoras: RespostaAncorasDoPainel) =>
  renderToStaticMarkup(createElement(TooltipProvider, null, createElement(TonsEAncoras, { tons, ancoras })));

describe("formato", () => {
  it("contagem com número ou amostra pequena; fração em porcento", () => {
    expect(textoClientes(1240)).toBe("1.240 Clientes");
    expect(textoClientes(null)).toBe("amostra pequena");
    expect(textoFracao(0.0625)).toBe("6,3%");
    expect(textoFracao(0)).toBe("0,0%");
    expect(textoFracao(null)).toBe("amostra pequena");
  });

  it("nome do Tom, período e barras", () => {
    expect(nomeDoTom({ codigo: "230", nome: "Natural Buff" })).toBe("230 Natural Buff");
    expect(nomeDoTom({ codigo: "230", nome: null })).toBe("230");
    expect(nomeDoTom({ codigo: "230", nome: "230" })).toBe("230");
    expect(textoPeriodo({ de: "2026-11-03T15:00:00.000Z", ate: "2026-12-03T15:00:00.000Z" })).toBe(
      "3 de novembro a 3 de dezembro",
    );
    expect(maiorDe([{ clientes: 40 }, { clientes: null }, { clientes: 80 }])).toBe(80);
    expect(larguraDaBarra(40, 80)).toBe(50);
    expect(larguraDaBarra(null, 80)).toBe(0);
    expect(larguraDaBarra(30, 0)).toBe(0);
  });
});

describe("tela", () => {
  it("as fixtures seguem o contrato", () => {
    for (const t of [TONS_COM_DADOS, TONS_VAZIO]) expect(RespostaTonsDoPainel.parse(t)).toEqual(t);
    for (const a of [ANCORAS_COM_DADOS, ANCORAS_VAZIO]) expect(RespostaAncorasDoPainel.parse(a)).toEqual(a);
  });

  it("com dados: Tons por Linha com swatch, rupturas, Âncoras e amostra pequena sem número", () => {
    const html = tela(TONS_COM_DADOS, ANCORAS_COM_DADOS);
    expect(html).toContain("Tons mais recomendados");
    expect(html).toContain("1.240 Clientes");
    expect(html).toContain("6,2%");
    expect(html).toContain("230 Natural Buff");
    expect(html).toContain("background-color:#d9a87f");
    expect(html).toContain("412 Clientes");
    expect(html).toContain("Ainda sem estoque");
    expect(html).toContain("Voltou ao estoque");
    expect(html).toContain("Maybelline Fit Me Matte");
    expect(html).toContain("amostra pequena");
    expect(html).not.toContain("Ainda não há Recomendações");
  });

  it("amostra pequena: um aviso só no alto; a célula mostra “—” e o texto fica para o leitor de tela", () => {
    const html = tela(TONS_COM_DADOS, ANCORAS_COM_DADOS);
    expect(html.match(/Alguns números aparecem como/g)).toHaveLength(1);
    expect(html).toContain('<span aria-hidden="true">—</span><span class="sr-only">amostra pequena</span>');
    // Nenhuma "amostra pequena" visível (fora do sr-only).
    expect(html.replaceAll('<span class="sr-only">amostra pequena</span>', "")).not.toContain("amostra pequena");
  });

  it("sem célula escondida, sem o aviso de amostra pequena", () => {
    const cheio = {
      ...TONS_COM_DADOS,
      linhas: TONS_COM_DADOS.linhas
        .filter((l) => l.clientes !== null)
        .map((l) => ({
          ...l,
          tons: l.tons.filter((t) => t.clientes !== null),
        })),
      rupturas: TONS_COM_DADOS.rupturas.filter((r) => r.clientes !== null),
    };
    const ancoras = {
      ...ANCORAS_COM_DADOS,
      marcas: ANCORAS_COM_DADOS.marcas.filter((m) => m.clientes !== null),
      linhas: ANCORAS_COM_DADOS.linhas.filter((l) => l.clientes !== null),
    };
    expect(tela(cheio, ancoras)).not.toContain("Alguns números aparecem como");
  });

  it("vazia: um aviso por seção, sem número", () => {
    const html = tela(TONS_VAZIO, ANCORAS_VAZIO);
    expect(html).toContain("Ainda não há Recomendações no período");
    expect(html).toContain("Nenhum Tom recomendado ficou sem estoque");
    expect(html).toContain("Nenhuma Cliente citou uma base");
    expect(html).not.toMatch(/\d Clientes</);
  });

  it("nunca fala de pele", () => {
    for (const html of [tela(TONS_COM_DADOS, ANCORAS_COM_DADOS), tela(TONS_VAZIO, ANCORAS_VAZIO)]) {
      expect(html).not.toMatch(/pele|skin|fitzpatrick|monk/i);
    }
  });
});

describe("cliente da API", () => {
  it("pede Tons e Âncoras com a Loja na query e confere o contrato", async () => {
    const urls: string[] = [];
    const respostas = [TONS_COM_DADOS, ANCORAS_COM_DADOS];
    const buscar = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(respostas.shift()), { headers: { "content-type": "application/json" } });
    }) as unknown as typeof fetch;
    const api = criarClienteApi({ urlApi: "https://api.tone.test", token: "tok", buscar });
    expect(await api.tons("minha-loja")).toEqual(TONS_COM_DADOS);
    expect(await api.ancoras("minha-loja")).toEqual(ANCORAS_COM_DADOS);
    expect(urls).toEqual([
      "https://api.tone.test/v1/painel/tons?loja=minha-loja",
      "https://api.tone.test/v1/painel/ancoras?loja=minha-loja",
    ]);
  });
});
