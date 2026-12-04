// A escolha da fonte do Google na Aparência: o Campo põe a ajuda no controle por um Slot, que só
// aceita um elemento. A lista (datalist) fica fora dele; dentro, a tela quebrava no navegador.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EscolhaDeFonte } from "../src/app/(painel)/[loja]/aparencia/escolha-de-fonte.tsx";

describe("EscolhaDeFonte", () => {
  it("renderiza o campo ligado à lista e à ajuda", () => {
    const html = renderToStaticMarkup(createElement(EscolhaDeFonte, { valor: "Playfair Display", aoMudar: () => {} }));
    expect(html).toMatch(
      /<input[^>]*list="fontes-google"[^>]*aria-describedby="fonte_google-ajuda"|<input[^>]*aria-describedby="fonte_google-ajuda"[^>]*list="fontes-google"/,
    );
    expect(html).toContain('<datalist id="fontes-google">');
  });
});
