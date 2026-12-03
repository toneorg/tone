// Partes puras do `scripts/loja-dev` (issue #4): edição do tema, SQL e leitura das saídas do Shopify
// CLI e da máquina do Fly. A execução contra a loja e o banco de produção fica fora dos testes.
import { describe, expect, it } from "vitest";
import { lerSaidaRemota } from "../scripts/loja-dev/fly.ts";
import { lerSaidaDoCli } from "../scripts/loja-dev/shopify.ts";
import { type LinhaDaAncora, literal, sqlDaLojaDev } from "../scripts/loja-dev/sql.ts";
import { embedLigado, inserirUmaVez, RENDER_BOTAO, RENDER_LOADER, removerLinha } from "../scripts/loja-dev/tema.ts";

describe("inserirUmaVez", () => {
  const layout = "<html>\n  <head>\n    {{ content_for_header }}\n  </head>\n</html>\n";

  it("põe o render antes do </head>, com o recuo de dentro do head", () => {
    expect(inserirUmaVez(layout, RENDER_LOADER, "</head>", "antes")).toBe(
      "<html>\n  <head>\n    {{ content_for_header }}\n    {% render 'tone' %}\n  </head>\n</html>\n",
    );
  });

  it("põe o render na linha seguinte à âncora, com o mesmo recuo", () => {
    const bloco = "  <x>\n    </product-form-component>\n  {%- else -%}\n";
    expect(inserirUmaVez(bloco, RENDER_BOTAO, "</product-form-component>", "depois")).toBe(
      "  <x>\n    </product-form-component>\n    {% render 'tone-botao', product: product %}\n  {%- else -%}\n",
    );
  });

  it("não muda nada na segunda vez", () => {
    const uma = inserirUmaVez(layout, RENDER_LOADER, "</head>", "antes") ?? "";
    expect(inserirUmaVez(uma, RENDER_LOADER, "</head>", "antes")).toBe(uma);
  });

  it("devolve null sem a âncora", () => {
    expect(inserirUmaVez("<div></div>", RENDER_LOADER, "</head>", "antes")).toBeNull();
  });
});

describe("app embed no tema", () => {
  const settings = (blocos: Record<string, unknown>) =>
    `/*\n * comentário da Shopify\n */\n${JSON.stringify({ current: { blocks: blocos } })}`;
  const TIPO = "shopify://apps/heytone/blocks/loader/0199-uuid";

  it("liga só com o bloco da tone sem disabled", () => {
    expect(embedLigado(settings({ a: { type: TIPO, disabled: false } }))).toBe(true);
    expect(embedLigado(settings({ a: { type: TIPO } }))).toBe(true);
    expect(embedLigado(settings({ a: { type: TIPO, disabled: true } }))).toBe(false);
    expect(embedLigado(settings({ a: { type: "shopify://apps/outro/blocks/loader/1" } }))).toBe(false);
    expect(embedLigado("lixo")).toBe(false);
    expect(embedLigado('{"current":"Default"}')).toBe(false);
  });

  it("tira o render do loader colado, com o recuo", () => {
    const layout = `<head>\n    ${RENDER_LOADER}\n  </head>`;
    expect(removerLinha(layout, RENDER_LOADER)).toBe("<head>\n  </head>");
    expect(removerLinha("<head></head>", RENDER_LOADER)).toBe("<head></head>");
  });
});

describe("sqlDaLojaDev", () => {
  const linha: LinhaDaAncora = {
    slug: "marca-linha",
    marca: "Marca d'Teste",
    nome: "Linha",
    tons: [
      {
        codigo: "110",
        nome: "110",
        ean: null,
        posicao: 0,
        profundidade: 0,
        subtom: null,
        cor: { hex: "#ffe7d4", lab: { l: 93, a: 5, b: 12 }, origem: "swatch", confianca: 0.5, swatchUrl: "https://x" },
      },
    ],
  };
  const sql = sqlDaLojaDev({
    loja: { slug: "tone-dev", nome: "Dev", dominios: ["dev.myshopify.com"], controlePct: 15 },
    produtos: [
      {
        linha,
        externoId: "1",
        handle: "base-marca-linha",
        titulo: "Base",
        variantes: [{ externoId: "11", sku: "110", codigo: "110", emEstoque: false }],
      },
    ],
    bibliotecaAtiva: [{ marca: "MAC", nome: "Studio Fix Fluid" }],
  });

  it("todo upsert que atualiza só grava o que difere", () => {
    const updates = sql.match(/do update set/g) ?? [];
    const guardados = sql.match(
      /do update set [^;]*\n\s*where \(.*\) is distinct from|do update set ativa = true where not/g,
    );
    expect(updates.length).toBeGreaterThan(0);
    expect(guardados?.length).toBe(updates.length);
  });

  it("escapa aspas e termina no relatório", () => {
    expect(sql).toContain("'Marca d''Teste'");
    expect(sql.trimEnd().split("\n\n").at(-1)).toMatch(/^select lj\.id as loja_id/);
  });

  it("literal recusa número inválido", () => {
    expect(() => literal(Number.NaN)).toThrow();
    expect(literal(null)).toBe("null");
    expect(literal(true)).toBe("true");
  });
});

describe("saídas", () => {
  it("lê o JSON do Shopify CLI no meio das linhas de progresso", () => {
    const saida = '{\n  "data": { "shop": { "name": "x" } }\n}\n\n{"type":"progress","status":"completed"}\n';
    expect(lerSaidaDoCli(saida)).toEqual({ data: { shop: { name: "x" } } });
  });

  it("acha a linha TONE_SQL na saída do flyctl", () => {
    const saida = 'Connecting to fdaa::2...\nTONE_SQL {"gravadas":0,"resultado":[{"a":1}]}\n';
    expect(lerSaidaRemota(saida)).toEqual({ gravadas: 0, resultado: [{ a: 1 }] });
    expect(() => lerSaidaRemota("nada")).toThrow(/não devolveu/);
  });
});
