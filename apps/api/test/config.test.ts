import { describe, expect, it } from "vitest";
import { lerConfig } from "../src/config.ts";

const URL_BANCO = "postgresql://postgres:senha-secreta@127.0.0.1:54432/postgres";

describe("lerConfig", () => {
  it("usa os padrões e aceita só o DATABASE_URL", () => {
    expect(lerConfig({ DATABASE_URL: URL_BANCO })).toEqual({
      ambiente: "development",
      porta: 8080,
      urlBanco: URL_BANCO,
      maxConexoes: 5,
      sentryDsn: undefined,
      versao: "dev",
      origensTone: [],
      limitePorMinuto: 120,
    });
  });

  it("lê as origens da tone como lista e trata vazio como ausente", () => {
    const config = lerConfig({
      DATABASE_URL: URL_BANCO,
      ORIGENS_TONE: " https://cdn.heytone.app/ , http://localhost:5173",
      SENTRY_DSN: "",
      VERSAO: "",
    });
    expect(config.origensTone).toEqual(["https://cdn.heytone.app", "http://localhost:5173"]);
    expect(config.sentryDsn).toBeUndefined();
    expect(config.versao).toBe("dev");
  });

  it("monta os erros do navegador só com um DSN do Sentry válido", () => {
    const dsn = "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7";
    expect(lerConfig({ DATABASE_URL: URL_BANCO, SENTRY_DSN_NAVEGADOR: "" }).errosNavegador).toBeUndefined();
    expect(
      lerConfig({ DATABASE_URL: URL_BANCO, SENTRY_DSN_NAVEGADOR: dsn, VERSAO: "abc", NODE_ENV: "production" })
        .errosNavegador,
    ).toEqual({ dsn, amostra: 0.1, versao: "abc", ambiente: "production" });
    expect(() => lerConfig({ DATABASE_URL: URL_BANCO, SENTRY_DSN_NAVEGADOR: "https://x@y/1" })).toThrow(
      /SENTRY_DSN_NAVEGADOR/,
    );
    expect(() => lerConfig({ DATABASE_URL: URL_BANCO, SENTRY_AMOSTRA_NAVEGADOR: "2" })).toThrow(
      /SENTRY_AMOSTRA_NAVEGADOR/,
    );
  });

  it("liga o convite de equipe só com a URL e a chave secreta do Supabase", () => {
    const chave = "sb_secret_0123456789abcdefghij";
    const url = "https://projeto.supabase.co";
    expect(lerConfig({ DATABASE_URL: URL_BANCO, SUPABASE_CHAVE_SECRETA: chave }).authAdmin).toBeUndefined();
    expect(lerConfig({ DATABASE_URL: URL_BANCO, SUPABASE_URL: url }).authAdmin).toBeUndefined();
    expect(
      lerConfig({ DATABASE_URL: URL_BANCO, SUPABASE_URL: url, SUPABASE_CHAVE_SECRETA: chave, URL_PAINEL: "" })
        .authAdmin,
    ).toEqual({ url, chave, urlPainel: undefined });
    expect(() => lerConfig({ DATABASE_URL: URL_BANCO, URL_PAINEL: "painel.heytone.app" })).toThrow(/URL_PAINEL/);
  });

  it("falha dizendo quais variáveis estão erradas, sem mostrar os valores", () => {
    expect(() => lerConfig({})).toThrow(/DATABASE_URL/);
    const erro = (() => {
      try {
        lerConfig({ DATABASE_URL: "mysql://u:senha-secreta@h/db", PORT: "0" });
      } catch (e) {
        return (e as Error).message;
      }
    })();
    expect(erro).toMatch(/DATABASE_URL/);
    expect(erro).toMatch(/PORT/);
    expect(erro).not.toMatch(/senha-secreta/);
  });
});
