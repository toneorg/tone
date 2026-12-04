import { describe, expect, it } from "vitest";
import { buscarFonteGoogle, FONTES_GOOGLE, pesosParaCarregar } from "../src/catalogo-de-fontes.ts";
import { FONTE_GOOGLE, pilhaDeFonte, urlDaFonteGoogle } from "../src/tema.ts";

describe("catálogo do Google Fonts", () => {
  it("tem as famílias populares e todo nome passa em FONTE_GOOGLE", () => {
    expect(FONTES_GOOGLE.length).toBeGreaterThan(1500);
    for (const f of ["Inter", "Playfair Display", "Montserrat", "Lato", "DM Sans"]) {
      expect(buscarFonteGoogle(f), f).not.toBeNull();
    }
    expect(FONTES_GOOGLE.every(([familia]) => FONTE_GOOGLE.test(familia))).toBe(true);
  });

  it("busca pelo nome exato", () => {
    expect(buscarFonteGoogle("Playfair Display")).toMatchObject({ familia: "Playfair Display", categoria: "serif" });
    expect(buscarFonteGoogle("playfair display")).toBeNull();
    expect(buscarFonteGoogle("")).toBeNull();
  });
});

describe("pesosParaCarregar", () => {
  it("os usados que a família tem; o mais perto para cada um que falta", () => {
    expect(pesosParaCarregar([100, 400, 600, 700, 900])).toEqual([400, 600, 700]);
    expect(pesosParaCarregar([400])).toEqual([400]);
    expect(pesosParaCarregar([300, 800])).toEqual([300, 800]);
    expect(pesosParaCarregar([])).toEqual([]);
  });
});

describe("pilhaDeFonte e urlDaFonteGoogle", () => {
  it("Google na frente, entre aspas; depois a da página; depois a reserva", () => {
    expect(pilhaDeFonte({ fonte: "Inter, sans-serif", fonte_google: "Playfair Display" }, "Georgia, serif")).toBe(
      '"Playfair Display", Inter, sans-serif, Georgia, serif',
    );
    expect(pilhaDeFonte({ fonte: null, fonte_google: "Lato" }, "system-ui")).toBe('"Lato", system-ui');
    expect(pilhaDeFonte({ fonte: null, fonte_google: null }, "inherit")).toBeNull();
    expect(pilhaDeFonte({ fonte: null, fonte_google: 'x"; } body {' }, "inherit")).toBeNull();
  });

  it("palavra global (inherit) fica fora: na lista ela invalida a font-family inteira", () => {
    expect(pilhaDeFonte({ fonte: null, fonte_google: "Playfair Display" }, "inherit")).toBe('"Playfair Display"');
    expect(pilhaDeFonte({ fonte: "Inter", fonte_google: null }, " INITIAL ")).toBe("Inter");
  });

  it("URL do proxy na API, com a família codificada", () => {
    expect(urlDaFonteGoogle("https://api.tone.test/", "Playfair Display")).toBe(
      "https://api.tone.test/fontes/css?familia=Playfair%20Display",
    );
  });
});
