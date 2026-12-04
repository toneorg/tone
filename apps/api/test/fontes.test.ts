import { describe, expect, it, vi } from "vitest";
import { rotasFontes } from "../src/rotas/fontes.ts";

const CSS_GOOGLE = `@font-face {
  font-family: 'Playfair Display';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/playfairdisplay/v40/abc_DEF-1.woff2) format('woff2');
}`;

function montar(resposta: () => Response = () => new Response(CSS_GOOGLE)) {
  const buscar = vi.fn(async (_url: string | URL | Request) => resposta());
  const app = rotasFontes({ urlApi: "https://api.tone.test/", buscar: buscar as unknown as typeof fetch });
  return { app, buscar };
}

describe("GET /fontes/css", () => {
  it("repassa a folha do Google com os pesos usados e as URLs dos arquivos reescritas para a API", async () => {
    const { app, buscar } = montar();
    const res = await app.request("/fontes/css?familia=Playfair%20Display");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/css");
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const css = await res.text();
    expect(css).toContain("https://api.tone.test/fontes/arquivo/s/playfairdisplay/v40/abc_DEF-1.woff2");
    expect(css).not.toContain("fonts.gstatic.com");
    expect(String(buscar.mock.calls[0]?.[0])).toBe(
      "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&display=swap",
    );
  });

  it("guarda a folha: a segunda Cliente não vai ao Google", async () => {
    const { app, buscar } = montar();
    await app.request("/fontes/css?familia=Playfair%20Display");
    await app.request("/fontes/css?familia=Playfair%20Display");
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it("família fora do catálogo: 404, sem ir ao Google", async () => {
    const { app, buscar } = montar();
    for (const familia of ["Nao Existe", "", "Arial;x", "playfair display"]) {
      const res = await app.request(`/fontes/css?familia=${encodeURIComponent(familia)}`);
      expect(res.status, familia).toBe(404);
    }
    expect(buscar).not.toHaveBeenCalled();
  });

  it("Google fora do ar: 502 sem cache (o Botão fica com a reserva)", async () => {
    const { app } = montar(() => new Response("erro", { status: 500 }));
    const res = await app.request("/fontes/css?familia=Playfair%20Display");
    expect(res.status).toBe(502);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("GET /fontes/arquivo/*", () => {
  it("repassa o woff2 com cache imutável e CORS", async () => {
    const { app, buscar } = montar(() => new Response(new Uint8Array([1, 2, 3])));
    const res = await app.request("/fontes/arquivo/s/playfairdisplay/v40/abc_DEF-1.woff2");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("font/woff2");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(String(buscar.mock.calls[0]?.[0])).toBe("https://fonts.gstatic.com/s/playfairdisplay/v40/abc_DEF-1.woff2");
  });

  it("não é proxy aberto: só caminho de woff2 do Google", async () => {
    const { app, buscar } = montar();
    for (const caminho of ["../etc/passwd", "s/x/v1/a.css", "l/font?kit=abc", "s/X/v1/a.woff2"]) {
      expect((await app.request(`/fontes/arquivo/${caminho}`)).status, caminho).toBe(404);
    }
    expect(buscar).not.toHaveBeenCalled();
  });

  it("a query da requisição não vai para o Google", async () => {
    const { app, buscar } = montar(() => new Response(new Uint8Array([1])));
    await app.request("/fontes/arquivo/s/x/v1/a.woff2?u=https://outro.example");
    expect(String(buscar.mock.calls[0]?.[0])).toBe("https://fonts.gstatic.com/s/x/v1/a.woff2");
  });
});
