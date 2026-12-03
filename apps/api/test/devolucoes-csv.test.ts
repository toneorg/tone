// Leitura do CSV de Devoluções por tom (issue #26), sem banco: formatos que as planilhas exportam.
import { describe, expect, it } from "vitest";
import { lerCsvDeDevolucoes } from "../src/devolucoes/csv.ts";

describe("lerCsvDeDevolucoes", () => {
  it("aceita BOM, `;`, CRLF, aspas com aspas dentro, colunas fora de ordem e motivo com acento", () => {
    const csv = '﻿Data;Motivo;SKU;Pedido\r\n1/2/2026;"Mais  Escuro";"A""B";123\r\n2026-12-03;SUBTOM;X;124\r\n';
    expect(lerCsvDeDevolucoes(csv)).toEqual({
      ok: true,
      linhas: [
        { linha: 2, pedido: "123", sku: 'A"B', motivo: "mais_escuro", data: "2026-02-01" },
        { linha: 3, pedido: "124", sku: "X", motivo: "subtom", data: "2026-12-03" },
      ],
      erros: [],
    });
  });

  it("exige variante ou SKU em cada linha e recusa arquivo grande demais", () => {
    const r = lerCsvDeDevolucoes("pedido,variante,sku,motivo,data\n1,,,outro,2026-12-01\n");
    expect(r).toEqual({ ok: true, linhas: [], erros: [{ linha: 2, erro: "campo_invalido", campo: "variante" }] });
    const grande = `pedido,sku,motivo,data\n${"1,X,outro,2026-12-01\n".repeat(5_001)}`;
    expect(lerCsvDeDevolucoes(grande)).toEqual({ ok: false, motivo: "linhas_demais" });
  });
});
