import { describe, expect, it } from "vitest";
import { AGENTE_PADRAO, fetchEducado, type OpcoesEducado, STATUS_ROBOTS } from "../src/http/educado.ts";
import { regrasRobots, robotsPermite } from "../src/http/robots.ts";
import { fetchFalso } from "./ajuda.ts";

/** Relógio falso: dormir só avança o tempo e anota a espera. */
function relogio() {
  let t = 0;
  const esperas: number[] = [];
  return {
    esperas,
    agora: () => t,
    dormir: async (ms: number) => {
      esperas.push(ms);
      t += ms;
    },
  };
}

const educado = (responder: Parameters<typeof fetchFalso>[0], extra: OpcoesEducado = {}) => {
  const falso = fetchFalso(responder);
  const r = relogio();
  const buscar = fetchEducado({ fetch: falso.buscar, robots: false, ...r, ...extra });
  return { ...falso, ...r, buscar };
};

describe("fetchEducado", () => {
  it("manda user-agent genérico e espaça os pedidos ao mesmo host", async () => {
    const { buscar, chamadas, esperas } = educado(() => new Response("ok"), { intervaloMs: 1000 });
    await Promise.all([buscar("https://a.exemplo/1"), buscar("https://a.exemplo/2"), buscar("https://b.exemplo/1")]);
    expect(new Headers(chamadas[0]!.init?.headers).get("user-agent")).toBe(AGENTE_PADRAO);
    expect(chamadas.map((c) => c.url)).toEqual(["https://a.exemplo/1", "https://b.exemplo/1", "https://a.exemplo/2"]);
    expect(esperas).toEqual([1000]);
  });

  it("tenta de novo um 503 com espera que dobra", async () => {
    const respostas = [503, 503, 200];
    const { buscar, chamadas, esperas } = educado(() => new Response("", { status: respostas.shift() }), {
      intervaloMs: 0,
      esperaMs: 100,
    });
    const res = await buscar("https://a.exemplo/x");
    expect(res.status).toBe(200);
    expect(chamadas).toHaveLength(3);
    expect(esperas).toEqual([100, 200]);
  });

  it("respeita o Retry-After de um 429, com teto", async () => {
    const respostas = [
      new Response("", { status: 429, headers: { "retry-after": "5" } }),
      new Response("", { status: 429, headers: { "retry-after": "999" } }),
      new Response("ok"),
    ];
    const { buscar, esperas } = educado(() => respostas.shift(), { intervaloMs: 0, esperaMaximaMs: 30_000 });
    expect((await buscar("https://a.exemplo/x")).status).toBe(200);
    expect(esperas).toEqual([5000, 30_000]);
  });

  it("devolve o último erro quando as tentativas acabam", async () => {
    const { buscar, chamadas } = educado(() => new Response("", { status: 500 }), { intervaloMs: 0, tentativas: 2 });
    expect((await buscar("https://a.exemplo/x")).status).toBe(500);
    expect(chamadas).toHaveLength(3);
  });

  it("não insiste num 403", async () => {
    const { buscar, chamadas } = educado(() => new Response("", { status: 403 }), { intervaloMs: 0 });
    expect((await buscar("https://a.exemplo/x")).status).toBe(403);
    expect(chamadas).toHaveLength(1);
  });

  it("tenta de novo uma falha de rede e, no fim, propaga o erro", async () => {
    let falhas = 0;
    const falso = async () => {
      falhas++;
      throw new TypeError("fetch failed");
    };
    const r = relogio();
    const buscar = fetchEducado({ fetch: falso, robots: false, intervaloMs: 0, tentativas: 1, ...r });
    await expect(buscar("https://a.exemplo/x")).rejects.toThrow("fetch failed");
    expect(falhas).toBe(2);
  });

  it("respeita o robots.txt da loja, lido uma vez por origem", async () => {
    const { buscar, chamadas } = educado(
      (url) =>
        url.endsWith("/robots.txt")
          ? new Response("User-agent: *\nDisallow: /checkout/\nDisallow: /*?PS*\n")
          : new Response("ok"),
      { robots: true, intervaloMs: 0 },
    );
    expect((await buscar("https://loja.exemplo/checkout/1")).status).toBe(STATUS_ROBOTS);
    expect((await buscar("https://loja.exemplo/busca?PS=20")).status).toBe(STATUS_ROBOTS);
    expect((await buscar("https://loja.exemplo/products.json")).status).toBe(200);
    expect(chamadas.map((c) => new URL(c.url).pathname)).toEqual(["/robots.txt", "/products.json"]);
  });

  it("proíbe tudo quando o robots.txt não responde (5xx), como manda a RFC 9309", async () => {
    const { buscar, chamadas } = educado(
      (url) => (url.endsWith("/robots.txt") ? new Response("", { status: 503 }) : new Response("ok")),
      { robots: true, intervaloMs: 0, tentativas: 0 },
    );
    expect((await buscar("https://loja.exemplo/products.json")).status).toBe(STATUS_ROBOTS);
    expect(chamadas).toHaveLength(1);
  });

  it("a espera de um 429 segura os outros pedidos ao mesmo host", async () => {
    const respostas = [
      new Response("", { status: 429, headers: { "retry-after": "3" } }),
      new Response("a"),
      new Response("b"),
    ];
    const { buscar, chamadas, agora } = educado(() => respostas.shift(), { intervaloMs: 0 });
    const tempos: number[] = [];
    await Promise.all([
      buscar("https://a.exemplo/1").then(() => tempos.push(agora())),
      buscar("https://a.exemplo/2").then(() => tempos.push(agora())),
    ]);
    expect(chamadas.map((c) => c.url)).toEqual(["https://a.exemplo/1", "https://a.exemplo/2", "https://a.exemplo/1"]);
    expect(Math.min(...tempos)).toBeGreaterThanOrEqual(3000);
  });

  it("não consulta o robots.txt num POST (Admin API)", async () => {
    const { buscar, chamadas } = educado(() => new Response("{}"), { robots: true, intervaloMs: 0 });
    await buscar("https://x.myshopify.com/admin/api/2025-10/graphql.json", { method: "POST" });
    expect(chamadas).toHaveLength(1);
  });
});

describe("robots.txt", () => {
  const regras = regrasRobots(
    "User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nAllow: /\nDisallow: /account/*\nAllow: /account/publico\nDisallow: /*.pdf$\n",
  );

  it("lê só o grupo de todos os agentes, com * e $", () => {
    expect(robotsPermite(regras, "/products.json")).toBe(true);
    expect(robotsPermite(regras, "/account/pedidos")).toBe(false);
    expect(robotsPermite(regras, "/account/publico")).toBe(true);
    expect(robotsPermite(regras, "/manual.pdf")).toBe(false);
    expect(robotsPermite(regras, "/manual.pdf?x=1")).toBe(true);
  });

  it("sem regras, tudo é permitido", () => {
    expect(robotsPermite(regrasRobots(""), "/qualquer")).toBe(true);
  });
});
