// Relato de erros do navegador ao Sentry sem SDK (issue #19).
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type ConfigDeErros,
  criarRelator,
  destinoDoDsn,
  limparMensagem,
  MAX_POR_PAGINA,
  montarEnvelope,
  quadrosDaPilha,
} from "../src/erros.ts";

const DSN = "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7";
const CONFIG: ConfigDeErros = { dsn: DSN, amostra: 1, versao: "abc123", ambiente: "production" };
const CTX = { origem: "widget" as const, loja: "marca", proprias: ["https://tone-api.fly.dev"] };

afterEach(() => vi.unstubAllGlobals());

function linhas(envelope: string) {
  return envelope.split("\n").map((l) => JSON.parse(l));
}

describe("destinoDoDsn", () => {
  it("monta a URL do envelope a partir do DSN", () => {
    expect(destinoDoDsn(DSN)).toBe(
      "https://o42.ingest.us.sentry.io/api/7/envelope/?sentry_key=0123456789abcdef0123456789abcdef&sentry_version=7",
    );
  });

  it("recusa o que não é um DSN do Sentry", () => {
    expect(destinoDoDsn("")).toBeNull();
    expect(destinoDoDsn("http://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7")).toBeNull();
    expect(destinoDoDsn("https://chave@o42.ingest.us.sentry.io/7")).toBeNull();
  });
});

describe("montarEnvelope", () => {
  it("leva tipo, mensagem sem valores, pilha só da tone e nenhum dado da Cliente", () => {
    const erro = new TypeError(`não achei "#c58f6b" do visitante 5b6c2f0e-8d1a-4c7e-9f3b-2a1d0c9e8f7a`);
    erro.stack = [
      "TypeError: ...",
      "    at a (https://tone-api.fly.dev/w/assets/index-abc.js?loja=marca&visitante=v-123:1:200)",
      "    at https://loja.com.br/cdn/tema.js:3:4",
      "b@https://tone-api.fly.dev/w/assets/index-abc.js:1:50",
    ].join("\n");
    const [cabecalho, item, evento] = linhas(montarEnvelope(erro, "window.error", CONFIG, CTX));
    expect(cabecalho).toMatchObject({ dsn: DSN, event_id: evento.event_id });
    expect(item).toEqual({ type: "event" });
    expect(evento).toMatchObject({
      platform: "javascript",
      level: "error",
      release: "abc123",
      environment: "production",
      sdk: { settings: { infer_ip: "never" } },
      tags: { origem: "widget", onde: "window.error", loja: "marca" },
    });
    expect(evento.event_id).toMatch(/^[0-9a-f]{32}$/);
    const excecao = evento.exception.values[0];
    expect(excecao.type).toBe("TypeError");
    expect(excecao.value).toBe('não achei "…" do visitante …');
    expect(excecao.stacktrace.frames).toEqual([
      { filename: "https://tone-api.fly.dev/w/assets/index-abc.js", lineno: 1, colno: 50 },
      { filename: "https://tone-api.fly.dev/w/assets/index-abc.js", lineno: 1, colno: 200 },
    ]);
    const texto = JSON.stringify(evento);
    expect(texto).not.toContain("c58f6b");
    expect(texto).not.toContain("v-123");
    expect(texto).not.toContain("loja.com.br");
  });

  it("valor que não é Error vai sem conteúdo", () => {
    const [, , evento] = linhas(montarEnvelope({ hex: "#c58f6b" }, "iniciar", CONFIG, CTX));
    expect(evento.exception.values[0]).toMatchObject({ type: "Error", value: "valor lançado sem ser Error" });
    expect(JSON.stringify(evento)).not.toContain("c58f6b");
  });
});

describe("limparMensagem", () => {
  it("troca aspas, cores, uuids e números longos por reticências", () => {
    expect(limparMensagem("Cannot read properties of undefined (reading 'tom')")).toBe(
      "Cannot read properties of undefined (reading '…')",
    );
    expect(limparMensagem("pedido 123456 com #abc")).toBe("pedido … com #…");
    expect(limparMensagem("falhou https://loja.com.br/p?visitante=abcdefgh123 para ana@x.com")).toBe("falhou … para …");
  });
});

describe("quadrosDaPilha", () => {
  it("ignora linhas sem arquivo e origens de fora", () => {
    expect(quadrosDaPilha("Error\n    at <anonymous>\n    at https://outra.com/a.js:1:1", ["https://a.b"])).toEqual([]);
  });
});

describe("criarRelator", () => {
  it("sem config ou com DSN inválido, não envia nada", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    criarRelator(undefined, CTX)(new Error("x"), "a");
    criarRelator({ ...CONFIG, dsn: "https://x@y/1" }, CTX)(new Error("x"), "a");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("envia texto sem credenciais nem Referer, respeita a amostra e o máximo por página", () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null));
    vi.stubGlobal("fetch", fetch);
    const sorteios = [0.5, 0.05];
    const relatar = criarRelator({ ...CONFIG, amostra: 0.1 }, CTX, () => sorteios.shift() ?? 0);
    relatar(new Error("fora da amostra"), "a");
    expect(fetch).not.toHaveBeenCalled();
    for (let i = 0; i < MAX_POR_PAGINA + 3; i++) relatar(new Error("x"), "a");
    expect(fetch).toHaveBeenCalledTimes(MAX_POR_PAGINA);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(destinoDoDsn(DSN));
    expect(init).toMatchObject({ method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true });
    expect(typeof init.body).toBe("string");
  });

  it("nunca lança, nem com fetch quebrado", () => {
    vi.stubGlobal("fetch", () => {
      throw new Error("bloqueado");
    });
    expect(() => criarRelator(CONFIG, CTX)(new Error("x"), "a")).not.toThrow();
    vi.stubGlobal("fetch", () => Promise.reject(new Error("rede")));
    expect(() => criarRelator(CONFIG, CTX)(new Error("x"), "a")).not.toThrow();
  });
});
