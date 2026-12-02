// O motor e o banco falam a mesma língua: cada lista de valores que o motor usa bate com o check da
// coluna correspondente nas migrations. Se um lado mudar sem o outro, este teste quebra antes da API.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONFIANCAS,
  CONTROLE_PCT_MAX,
  GRUPOS,
  ORIGENS_DA_COR,
  RESPOSTAS_DE_ACERTO_NO_BANCO,
  type RespostaDeAcerto,
  respostaDeAcertoDoBanco,
  respostaDeAcertoParaBanco,
  SUBTONS,
} from "../src/index.ts";

const pasta = join(import.meta.dirname, "..", "..", "..", "supabase", "migrations");
const sql = readdirSync(pasta)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(pasta, f), "utf8"))
  .join("\n");

/** Os valores do último `check (<coluna> in (...))` das migrations, em ordem alfabética. */
function valoresDoCheck(coluna: string): string[] {
  const achados = [...sql.matchAll(new RegExp(`\\b${coluna}\\s+in\\s*\\(([^)]*)\\)`, "g"))];
  const lista = achados.at(-1)?.[1];
  if (!lista) throw new Error(`sem check para ${coluna}`);
  return [...lista.matchAll(/'([^']+)'/g)].map((m) => m[1] ?? "").sort();
}

const ordenado = (valores: readonly string[]) => [...valores].sort();

describe("motor e banco", () => {
  it("Subtom, Confiança e grupo do sorteio têm os mesmos valores", () => {
    expect(ordenado(SUBTONS)).toEqual(valoresDoCheck("subtom"));
    expect(ordenado(CONFIANCAS)).toEqual(valoresDoCheck("confianca"));
    expect(ordenado(GRUPOS)).toEqual(valoresDoCheck("value"));
  });

  it("o teto do Grupo de controle é o do check de lojas.controle_pct", () => {
    const faixa = /controle_pct\b[^\n]*check \(controle_pct between (\d+) and (\d+)\)/.exec(sql);
    expect(faixa?.slice(1).map(Number)).toEqual([0, CONTROLE_PCT_MAX]);
  });

  it("a origem da Cor de referência é a de tons.cor_origem", () => {
    expect(ordenado(ORIGENS_DA_COR)).toEqual(valoresDoCheck("cor_origem"));
  });

  it("a resposta da Pergunta de acerto vai e volta pela coluna acertos.resposta", () => {
    expect(ordenado(Object.keys(RESPOSTAS_DE_ACERTO_NO_BANCO))).toEqual(valoresDoCheck("resposta"));
    for (const valor of valoresDoCheck("resposta")) {
      const resposta = respostaDeAcertoDoBanco(valor);
      expect(resposta).not.toBeNull();
      expect(respostaDeAcertoParaBanco(resposta as RespostaDeAcerto)).toBe(valor);
    }
    expect(respostaDeAcertoDoBanco("toString")).toBeNull();
    expect(respostaDeAcertoDoBanco("ficou_certo")).toBeNull();
  });
});
