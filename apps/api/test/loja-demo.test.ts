// Partes puras do `scripts/loja-demo` (issue #34): o catálogo da marca fictícia e o SQL da Loja `demo`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOJA_DEMO, PRODUTOS_DA_DEMO, produtosDaDemo } from "../scripts/loja-demo/catalogo.ts";
import { type LinhaDaAncora, sqlDaLojaDev } from "../scripts/loja-dev/sql.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const lerAncora = (slug: string): LinhaDaAncora =>
  JSON.parse(readFileSync(join(RAIZ, "data", "ancoras", `${slug}.json`), "utf8")) as LinhaDaAncora;

const produtos = produtosDaDemo(lerAncora);

describe("catálogo da Loja demo", () => {
  it("usa só a marca fictícia, sem EAN nem foto de swatch da marca real", () => {
    for (const p of produtos) {
      const origem = lerAncora(PRODUTOS_DA_DEMO.find((d) => d.handle === p.handle)?.ancora ?? "");
      expect(p.titulo).not.toContain(origem.marca);
      expect(p.linha.marca).toBe("Olmé");
      expect(p.linha.tons.every((t) => t.ean === null && t.nome === null && t.cor.swatchUrl === null)).toBe(true);
      expect(p.linha.tons.every((t) => t.cor.lab)).toBe(true);
    }
  });

  it("dá a cada Tom uma Variante com id único e estável", () => {
    const ids = produtos.flatMap((p) => p.variantes.map((v) => v.externoId));
    expect(new Set(ids).size).toBe(ids.length);
    expect(produtos[0]?.variantes[0]?.externoId).toBe("900001001");
    for (const p of produtos) expect(p.variantes.map((v) => v.codigo)).toEqual(p.linha.tons.map((t) => t.codigo));
  });
});

describe("SQL da Loja demo", () => {
  const sql = sqlDaLojaDev({ loja: LOJA_DEMO, produtos, bibliotecaAtiva: [] });

  it("grava os domínios do site, Grupo de controle 0% e status ativa", () => {
    expect(sql).toContain("array['heytone.app', 'www.heytone.app']::text[], 'shopify', 0, 'ativa')");
    expect(sql).toMatch(/on conflict \(slug\) do update set .*status = excluded\.status/);
  });

  it("não mexe na Biblioteca de âncoras", () => {
    expect(sql).not.toContain("where l.loja_id is null and not l.ativa");
  });
});
