// O arquivo como sai de `/l/{loja}.js`: bundle minificado + config embutida, rodando numa PDP de
// fixture. Também o orçamento de 15 KB gzip (o mesmo número do passo de CI `pnpm --filter
// @tone/loader build`).
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CONFIG_DE_EXEMPLO, construirLoader, medir, ORCAMENTO_GZIP } from "../construir.mjs";
import { montarScript, SCRIPT_DESLIGADO } from "../src/servir.ts";
import { botaoNaPagina, config, esperar, montarPagina } from "./ambiente.ts";

let bundle = "";
beforeAll(async () => {
  bundle = await construirLoader();
}, 30_000);

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  vi.unstubAllGlobals();
});

/** U+2028: válido em JSON, mas fim de linha em JS antigo. */
const LS = String.fromCharCode(0x2028);

// Como o navegador roda um script clássico: no escopo global.
const rodar = (script: string) => new Function(script)();

describe("bundle do loader", () => {
  it("cabe em 15 KB gzip com a config embutida", async () => {
    const { gzip } = await medir(bundle);
    expect(gzip).toBeLessThanOrEqual(ORCAMENTO_GZIP);
  });

  it("não leva zod nem o motor inteiro (só o sorteio)", () => {
    expect(bundle).not.toMatch(/ZodError|deltaE|PERGUNTAS_DO_QUIZ/);
  });

  it("na PDP de fixture, desenha o Botão no espaço reservado e não vaza globais além de window.tone", async () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1" });
    const antes = new Set(Object.keys(window));
    rodar(montarScript(bundle, config({ controle_pct: 0 })));
    await esperar();
    await esperar();
    expect(chamadas.find((c) => c.url.includes("/produto?"))?.url).toBe(
      "https://api.tone.test/v1/lojas/marca/produto?id=9001",
    );
    expect(botaoNaPagina()?.textContent).toContain("Descubra seu tom");
    expect(document.querySelector("[data-tone-botao] [data-tone-host]")).toBeTruthy();
    const novas = Object.keys(window).filter((k) => !antes.has(k));
    expect(novas.filter((k) => k !== "dataLayer")).toEqual(["tone"]);
  });

  it("com a API fora do ar, a página segue sem Botão e sem erro", async () => {
    montarPagina({ visitante: "visitante-fixo-1", respostaProduto: { status: 500 } });
    expect(() => rodar(montarScript(bundle, config({ controle_pct: 0 })))).not.toThrow();
    await esperar();
    expect(botaoNaPagina()).toBeFalsy();
  });

  it("config que fecha <script> não escapa do JSON", () => {
    const script = montarScript(bundle, {
      ...CONFIG_DE_EXEMPLO,
      tema: { ...CONFIG_DE_EXEMPLO.tema, textos: { botao: `</script><b>${LS}` } },
    });
    expect(script).not.toContain("</script>");
    expect(script).not.toContain(LS);
  });

  it("script desligado não faz nada", () => {
    const chamadas = montarPagina({ visitante: "visitante-fixo-1" });
    rodar(SCRIPT_DESLIGADO);
    expect(chamadas).toEqual([]);
  });
});
