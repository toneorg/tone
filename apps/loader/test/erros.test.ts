// Erros do loader para o Sentry (issue #19): só com `erros` na config, sem id de Visitante.
import { afterEach, describe, expect, it, vi } from "vitest";
import { ligarErros } from "../src/erros.ts";
import { protegido } from "../src/iniciar.ts";
import { config } from "./ambiente.ts";

const ERROS = {
  dsn: "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7",
  amostra: 1,
  versao: "abc123",
  ambiente: "test",
};

afterEach(() => {
  ligarErros(config(), undefined); // volta ao relator desligado
  vi.unstubAllGlobals();
});

function falhar(): never {
  throw new TypeError("quebrou no tema da Loja");
}

describe("erros do loader", () => {
  it("sem `erros` na config, nada vai ao Sentry e a página segue", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    ligarErros(config(), "https://api.tone.test/l/marca.js");
    expect(protegido(falhar, "padrao")()).toBe("padrao");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("com `erros`, o erro pego por `protegido` vira um envelope, sem o Visitante", () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null));
    vi.stubGlobal("fetch", fetch);
    localStorage.setItem("tone_vid", "visitante-secreto");
    ligarErros(config({ erros: ERROS }), "https://api.tone.test/l/marca.js");
    expect(protegido(falhar, "padrao")()).toBe("padrao");
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/o42\.ingest\.us\.sentry\.io\/api\/7\/envelope\//);
    const evento = JSON.parse(String(init.body).split("\n")[2] as string);
    expect(evento.tags).toEqual({ origem: "loader", onde: "protegido", loja: "marca" });
    expect(evento.exception.values[0]).toMatchObject({ type: "TypeError", value: "quebrou no tema da Loja" });
    expect(String(init.body)).not.toContain("visitante-secreto");
  });
});
