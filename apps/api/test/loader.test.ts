// `GET /l/{loja}.js` (issue #16): o loader com a config da Loja embutida, sem banco (Lojas de mentira).
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RespostaErro } from "@tone/contracts";
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { describe, expect, it } from "vitest";
import { criarApp, type Deps } from "../src/app.ts";
import { caminhosDoLoader, lerLoader } from "../src/loader.ts";
import { seletoresDaLoja, temaDaAparencia } from "../src/lojas/aparencia.ts";
import type { LojaPublica } from "../src/lojas/repositorio.ts";
import type { DadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";

const LOJA: LojaPublica = {
  id: "5b6c2f0e-8d1a-4c7e-9f3b-2a1d0c9e8f7a",
  slug: "marca",
  dominios: ["marca.com.br"],
  controlePct: 20,
  plataforma: "shopify",
  aparencia: { cor_primaria: "#AA0000", raio_px: 12, textos: { botao: "Ache seu tom" }, extra: "fora" },
  seletores: { botao: ".product-form", posicao: "antes", outro: 1 },
};

/** Captura a config: o "bundle" de mentira guarda `TONE_CONFIG` num global. */
const BUNDLE = "globalThis.__config = TONE_CONFIG;";

function montar(extra: Partial<Deps> = {}, porIpNoLoader = 100) {
  const consultas: string[] = [];
  const app = criarApp({
    log: { info: () => {}, erro: () => {} },
    versao: "teste",
    bancoResponde: async () => true,
    dados: {} as DadosRuntime,
    lojas: {
      async publicaPorSlug(slug) {
        consultas.push(slug);
        return slug === LOJA.slug ? LOJA : null;
      },
    },
    limite: { porIp: new LimiteDeRequisicoes(1, 60_000), porLoja: new LimiteDeRequisicoes(1, 60_000) },
    origensTone: [],
    loader: {
      codigo: BUNDLE,
      urlApi: "https://api.tone.test/",
      urlWidget: "https://widget.tone.test",
      limite: new LimiteDeRequisicoes(porIpNoLoader, 60_000),
    },
    ...extra,
  });
  return { app, consultas };
}

function configDoScript(script: string): ConfigDoLoader {
  new Function(script)();
  return (globalThis as unknown as { __config: ConfigDoLoader }).__config;
}

describe("GET /l/{loja}.js", () => {
  it("serve o loader com a config da Loja embutida (uuid para o sorteio, tema filtrado)", async () => {
    const r = await montar().app.request("/l/marca.js");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(r.headers.get("cache-control")).toBe("public, max-age=300");
    expect(r.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    const script = await r.text();
    expect(script).toContain(BUNDLE);
    expect(configDoScript(script)).toEqual({
      api: "https://api.tone.test",
      widget: "https://widget.tone.test",
      loja: "marca",
      loja_id: LOJA.id,
      plataforma: "shopify",
      controle_pct: 20,
      tema: {
        cor_primaria: "#AA0000",
        cor_texto_primaria: "#ffffff",
        fonte: null,
        fonte_google: null,
        raio_px: 12,
        textos: { botao: "Ache seu tom" },
        fotos_das_ancoras: false,
      },
      seletores: { botao: ".product-form", posicao: "antes" },
    } satisfies ConfigDoLoader);
  });

  it("comprime com gzip quando o navegador aceita", async () => {
    const { app } = montar({
      loader: { codigo: BUNDLE.repeat(200), urlApi: "https://api.tone.test", urlWidget: "https://widget.tone.test" },
    });
    const r = await app.request("/l/marca.js", { headers: { "Accept-Encoding": "gzip" } });
    expect(r.headers.get("content-encoding")).toBe("gzip");
  });

  it("sem URL_API, usa a origem da requisição", async () => {
    const { app } = montar({ loader: { codigo: BUNDLE, urlWidget: "https://widget.tone.test" } });
    const r = await app.request("https://api.exemplo.test/l/marca.js");
    expect(configDoScript(await r.text()).api).toBe("https://api.exemplo.test");
  });

  it("com Sentry do navegador, a config leva `erros` (issue #19)", async () => {
    const erros = {
      dsn: "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7",
      amostra: 0.1,
      versao: "abc",
      ambiente: "test",
    };
    const { app } = montar({ loader: { codigo: BUNDLE, urlWidget: "https://widget.tone.test", erros } });
    expect(configDoScript(await (await app.request("/l/marca.js")).text()).erros).toEqual(erros);
  });

  it("sem URL do Widget, serve um script que não faz nada", async () => {
    const { app } = montar({ loader: { codigo: BUNDLE } });
    const r = await app.request("/l/marca.js");
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain(BUNDLE);
  });

  it("Loja inexistente, pausada ou slug inválido: 404 sem ir ao banco com lixo", async () => {
    const { app, consultas } = montar();
    for (const caminho of ["/l/outra.js", "/l/marca", "/l/MARCA.js", "/l/..%2Fx.js"]) {
      const r = await app.request(caminho);
      expect(r.status).toBe(404);
      expect(RespostaErro.parse(await r.json()).erro).toMatch(/nao_encontrad/);
    }
    expect(consultas).toEqual(["outra"]);
  });

  it("limite por IP próprio (o do runtime, aqui 1/min, não conta)", async () => {
    const { app } = montar({}, 1);
    expect((await app.request("/l/marca.js")).status).toBe(200);
    const r = await app.request("/l/marca.js");
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBeTruthy();
  });
});

describe("Aparência e seletores da Loja", () => {
  it("campo inválido cai no padrão, campo por campo; raio grande demais fica no máximo", () => {
    expect(
      temaDaAparencia({
        cor_primaria: "red;background:url(x)",
        cor_texto_primaria: "#000",
        fonte: "Inter; color: red",
        raio_px: 500,
        textos: { botao: 1 },
      }),
    ).toEqual({
      cor_primaria: "#292420",
      cor_texto_primaria: "#000",
      fonte: null,
      fonte_google: null,
      raio_px: 24,
      textos: {},
      fotos_das_ancoras: false,
    });
    expect(temaDaAparencia({ fonte_google: "Playfair Display" }).fonte_google).toBe("Playfair Display");
    expect(temaDaAparencia({ fonte_google: "Inter;x" }).fonte_google).toBeNull();
    expect(temaDaAparencia(null).cor_primaria).toBe("#292420");
    expect(temaDaAparencia({ fonte: "'Host Grotesk', sans-serif" }).fonte).toBe("'Host Grotesk', sans-serif");
  });

  it("seletores: só os conhecidos, sem chaves vazias", () => {
    expect(seletoresDaLoja({ botao: "", posicao: "meio", produto: "#p" })).toEqual({ produto: "#p" });
    expect(seletoresDaLoja([])).toEqual({});
  });
});

describe("lerLoader", () => {
  it("acha o bundle no primeiro caminho que existe", () => {
    const dir = mkdtempSync(join(tmpdir(), "loader-"));
    const arquivo = join(dir, "loader.js");
    writeFileSync(arquivo, "codigo();\n");
    expect(lerLoader([join(dir, "nao.js"), arquivo])).toBe("codigo();");
    expect(lerLoader([join(dir, "nao.js")])).toBeNull();
    expect(caminhosDoLoader(arquivo)).toEqual([arquivo]);
    expect(caminhosDoLoader(undefined, "file:///app/main.js")).toEqual(["/app/loader.js", "/loader/dist/loader.js"]);
  });
});
