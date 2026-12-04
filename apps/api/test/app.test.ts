import { RespostaErro, RespostaSaude } from "@tone/contracts";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { criarApp, type Deps } from "../src/app.ts";
import { bancoResponde, conectar } from "../src/banco.ts";
import { type Campos, vaiParaOSentry } from "../src/log.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { guardaDaLoja } from "../src/rotas/guarda-loja.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import type { ContextoDaRequisicao } from "../src/tipos.ts";

const sql = conectar(inject("urlBanco"), { max: 2 });

beforeAll(async () => {
  await sql`
    insert into public.lojas (slug, nome, dominios, plataforma, status) values
      ('app-ativa', 'Ativa', '{ativa.com.br,www.ativa.com.br}', 'shopify', 'ativa'),
      ('app-encerrada', 'Encerrada', '{encerrada.com.br}', 'outra', 'encerrada'),
      ('app-outra', 'Outra', '{outra.com.br}', 'vtex', 'ativa')`;
});
afterAll(() => sql.end());

const limites = (porIp: number, porLoja: number) => ({
  porIp: new LimiteDeRequisicoes(porIp, 60_000),
  porLoja: new LimiteDeRequisicoes(porLoja, 60_000),
});
const codigo = async (r: Response) => RespostaErro.parse(await r.json()).erro;

type Linha = { nivel: string; msg: string } & Campos;

function montar(extra: Partial<Deps> = {}) {
  const linhas: Linha[] = [];
  const erros: { erro: unknown; contexto: ContextoDaRequisicao }[] = [];
  const registrar = (nivel: string) => (msg: string, campos?: Campos) => linhas.push({ nivel, msg, ...campos });
  const app = criarApp({
    log: { info: registrar("info"), erro: registrar("erro") },
    versao: "abc123",
    bancoResponde: () => bancoResponde(sql),
    dados: dadosRuntime(sql),
    lojas: repositorioLojas(sql),
    limite: limites(100, 100),
    origensTone: ["https://widget.tone.test"],
    loader: { codigo: "" },
    relatarErro: (erro, contexto) => erros.push({ erro, contexto }),
    ...extra,
  });
  return { app, linhas, erros };
}

describe("GET /health", () => {
  it("responde ok com o banco no ar", async () => {
    const r = await montar().app.request("/health");
    expect(r.status).toBe(200);
    expect(RespostaSaude.parse(await r.json())).toEqual({ status: "ok", versao: "abc123" });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("responde 503 quando o banco não responde", async () => {
    const r = await montar({ bancoResponde: async () => false }).app.request("/health");
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ status: "indisponivel", versao: "abc123" });
  });
});

describe("erros", () => {
  it("rota desconhecida dá 404 no formato do contrato, com o request_id do cabeçalho", async () => {
    const r = await montar().app.request("/nada", { headers: { "X-Request-Id": "req-1" } });
    expect(r.status).toBe(404);
    expect(r.headers.get("x-request-id")).toBe("req-1");
    expect(RespostaErro.parse(await r.json())).toEqual({ erro: "nao_encontrado", request_id: "req-1" });
  });

  it("erro inesperado vira 500 genérico; o detalhe vai só para o log e o Sentry", async () => {
    const { app, linhas, erros } = montar();
    app.get("/explode", () => {
      throw new Error('relation "segredo" does not exist');
    });
    const r = await app.request("/explode", { headers: { "X-Request-Id": "req-2" } });
    expect(r.status).toBe(500);
    const corpo = await r.text();
    expect(corpo).not.toMatch(/segredo/);
    expect(JSON.parse(corpo)).toEqual({ erro: "erro_interno", request_id: "req-2" });
    expect(erros).toHaveLength(1);
    expect(erros[0]?.contexto).toMatchObject({
      requestId: "req-2",
      metodo: "GET",
      caminho: "/explode",
      rota: "/explode",
    });
    expect(linhas).toContainEqual(
      expect.objectContaining({ nivel: "erro", msg: "erro_nao_tratado", request_id: "req-2" }),
    );
  });

  it("corpo grande demais dá 413", async () => {
    const { app } = montar();
    app.post("/eco", async (c) => c.text(await c.req.text()));
    const r = await app.request("/eco", { method: "POST", body: "x".repeat(300 * 1024) });
    expect(r.status).toBe(413);
    expect(await codigo(r)).toBe("corpo_grande_demais");
  });
});

describe("log por requisição", () => {
  it("uma linha com request_id, rota, status, duração e Loja, sem query string", async () => {
    const { app, linhas } = montar();
    await app.request("/v1/lojas/app-ativa/nada?visitante=v-123", { headers: { "X-Request-Id": "req-3" } });
    const linha = linhas.find((l) => l.msg === "requisicao");
    expect(linha).toMatchObject({
      request_id: "req-3",
      metodo: "GET",
      caminho: "/v1/lojas/app-ativa/nada",
      status: 404,
      loja: "app-ativa",
    });
    // O padrão da rota (sem ids) agrupa no Sentry; aqui, a guarda da Loja foi a última a casar.
    expect(linha?.rota).toMatch(/^\/v1\/lojas\/:loja/);
    expect(typeof linha?.ms).toBe("number");
    expect(JSON.stringify(linhas)).not.toMatch(/v-123/);
  });
});

describe("guarda do runtime público", () => {
  const preflight = (origem: string, loja = "app-ativa") =>
    montar().app.request(`/v1/lojas/${loja}/nada`, {
      method: "OPTIONS",
      headers: { Origin: origem, "Access-Control-Request-Method": "GET" },
    });

  it("responde o preflight de um domínio da Loja", async () => {
    const r = await preflight("https://www.ativa.com.br");
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe("https://www.ativa.com.br");
    expect(r.headers.get("vary")).toBe("Origin");
  });

  it("aceita as origens da tone em qualquer Loja", async () => {
    const r = await preflight("https://widget.tone.test");
    expect(r.status).toBe(204);
  });

  it("recusa origem de fora da Loja, inclusive domínio de outra Loja", async () => {
    const r = await preflight("https://encerrada.com.br");
    expect(r.status).toBe(403);
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
    expect(await codigo(r)).toBe("origem_nao_permitida");
  });

  it("Loja inexistente, encerrada ou com slug inválido dá 404 sem consultar nada além", async () => {
    for (const loja of ["nao-existe", "app-encerrada", "Slug_Invalido"]) {
      const r = await preflight("https://ativa.com.br", loja);
      expect(r.status).toBe(404);
      expect(await codigo(r)).toBe("loja_nao_encontrada");
    }
  });

  it("aceita ?loja= quando a rota não leva a Loja no caminho", async () => {
    const { app } = montar();
    app.get(
      "/v1/teste",
      guardaDaLoja({ lojas: repositorioLojas(sql), limite: limites(10, 10), origensTone: [] }),
      (c) => c.json({ loja: c.get("loja")?.slug }),
    );
    const r = await app.request("/v1/teste?loja=app-ativa", { headers: { Origin: "https://ativa.com.br" } });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ loja: "app-ativa" });
    expect(r.headers.get("access-control-allow-origin")).toBe("https://ativa.com.br");
  });

  it("limita por IP e Loja e diz quando tentar de novo", async () => {
    const { app } = montar({ limite: limites(100, 2) });
    const chamar = (ip: string, loja = "app-ativa") =>
      app.request(`/v1/lojas/${loja}/nada`, { headers: { "Fly-Client-IP": ip } });
    expect((await chamar("1.1.1.1")).status).toBe(404);
    expect((await chamar("1.1.1.1")).status).toBe(404);
    const barrada = await chamar("1.1.1.1");
    expect(barrada.status).toBe(429);
    expect(Number(barrada.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await codigo(barrada)).toBe("limite_de_requisicoes");
    expect((await chamar("2.2.2.2")).status).toBe(404);
    // Mesmo IP em outra Loja passa a guarda e cai no 404 da rota (que não existe).
    expect(await codigo(await chamar("1.1.1.1", "app-outra"))).toBe("nao_encontrado");
  });

  it("limita por IP antes de ir ao banco, para quem varre slugs inventados", async () => {
    const consultas: string[] = [];
    const lojas = repositorioLojas(sql);
    const { app } = montar({
      limite: limites(3, 100),
      lojas: {
        publicaPorSlug: (slug) => {
          consultas.push(slug);
          return lojas.publicaPorSlug(slug);
        },
      },
    });
    const status = [];
    for (const n of [1, 2, 3, 4, 5]) {
      status.push(
        (await app.request(`/v1/lojas/inventada-${n}/x`, { headers: { "Fly-Client-IP": "3.3.3.3" } })).status,
      );
    }
    expect(status).toEqual([404, 404, 404, 429, 429]);
    expect(consultas).toHaveLength(3);
  });

  it("marca Vary: Origin também sem Origin e na recusa", async () => {
    const r = await montar().app.request("/v1/lojas/app-ativa/nada");
    expect(r.headers.get("vary")).toBe("Origin");
    expect((await preflight("https://encerrada.com.br")).headers.get("vary")).toBe("Origin");
  });
});

describe("o que o log manda ao Sentry", () => {
  it("erros e eventos sempre; requisição só com 5xx ou lenta", () => {
    expect(vaiParaOSentry("erro", "erro_nao_tratado")).toBe(true);
    expect(vaiParaOSentry("info", "painel_aparencia", { loja: "x" })).toBe(true);
    expect(vaiParaOSentry("info", "requisicao", { status: 200, ms: 12 })).toBe(false);
    expect(vaiParaOSentry("info", "requisicao", { status: 404, ms: 3 })).toBe(false);
    expect(vaiParaOSentry("info", "requisicao", { status: 503, ms: 3 })).toBe(true);
    expect(vaiParaOSentry("info", "requisicao", { status: 200, ms: 1500 })).toBe(true);
  });
});
