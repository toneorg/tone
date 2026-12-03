// CSV de Devoluções por tom (RF-701): lê o arquivo que o Lojista sobe no painel ou que o sistema da
// Loja manda, e devolve cada linha já validada ou com o erro dela. Não vai ao banco.
//
// Aceita o que as planilhas costumam exportar: separador `,` ou `;` (Excel em português), aspas
// com `""` dentro, BOM do UTF-8, fim de linha CRLF, colunas em qualquer ordem e com maiúsculas,
// motivo com espaço ou acento ("Mais claro") e data `AAAA-MM-DD` ou `DD/MM/AAAA`.
import { ColunaCsv, CorpoDevolucao, type ErroDaLinha, MAX_LINHAS_CSV, MotivoDevolucao } from "@tone/contracts";

/** Linha válida do CSV, com o número dela no arquivo (cabeçalho = 1). */
export type LinhaDevolucao = CorpoDevolucao & { linha: number };

export type CsvLido =
  | { ok: true; linhas: LinhaDevolucao[]; erros: ErroDaLinha[] }
  | { ok: false; motivo: "vazio" | "cabecalho" | "linhas_demais" | "aspas" };

type Coluna = ColunaCsv;

/** Quebra o texto em registros e campos (RFC 4180). `null` se uma aspa abre e não fecha. */
function registros(texto: string, sep: string): string[][] | null {
  const saida: string[][] = [];
  let campo = "";
  let registro: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch !== '"') campo += ch;
      else if (texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else aspas = false;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) {
      registro.push(campo);
      campo = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      registro.push(campo);
      saida.push(registro);
      registro = [];
      campo = "";
    } else campo += ch;
  }
  if (aspas) return null;
  if (campo !== "" || registro.length > 0) {
    registro.push(campo);
    saida.push(registro);
  }
  return saida;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
const normalizarNome = (s: string) => semAcento(s).trim().toLowerCase().replace(/\s+/g, "_");

/** "Mais claro", "MAIS_ESCURO", "Subtom" → valor do enum; o resto fica como veio (e falha na validação). */
function normalizarMotivo(valor: string): string {
  const m = normalizarNome(valor);
  return MotivoDevolucao.safeParse(m).success ? m : valor;
}

/** `DD/MM/AAAA` → `AAAA-MM-DD`; o resto fica como veio. */
function normalizarData(valor: string): string {
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(valor.trim());
  if (!br) return valor.trim();
  const [, d = "", m = "", a = ""] = br;
  return `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** O separador é o que aparece mais no cabeçalho, entre `,` e `;`. */
function separador(cabecalho: string): string {
  const contar = (c: string) => cabecalho.split(c).length;
  return contar(";") > contar(",") ? ";" : ",";
}

function lerLinha(campos: string[], indices: Map<Coluna, number>, linha: number): LinhaDevolucao | ErroDaLinha {
  const valor = (c: Coluna) => {
    const i = indices.get(c);
    const v = i === undefined ? "" : (campos[i] ?? "").trim();
    return v === "" ? undefined : v;
  };
  const motivo = valor("motivo");
  const data = valor("data");
  const corpo = {
    pedido: valor("pedido"),
    variante: valor("variante"),
    sku: valor("sku"),
    motivo: motivo && normalizarMotivo(motivo),
    data: data && normalizarData(data),
  };
  const r = CorpoDevolucao.safeParse(corpo);
  if (r.success) return { ...r.data, linha };
  const campo = ColunaCsv.safeParse(r.error.issues[0]?.path[0]).data;
  return { linha, erro: "campo_invalido", ...(campo ? { campo } : {}) };
}

export function lerCsvDeDevolucoes(texto: string): CsvLido {
  const limpo = texto.replace(/^﻿/, "");
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? "";
  const todos = registros(limpo, separador(primeira));
  if (!todos) return { ok: false, motivo: "aspas" };
  const naoVazios = todos.map((campos, i) => ({ campos, linha: i + 1 })).filter((r) => r.campos.some((c) => c.trim()));
  const [cabecalho, ...dados] = naoVazios;
  if (!cabecalho || dados.length === 0) return { ok: false, motivo: "vazio" };
  if (dados.length > MAX_LINHAS_CSV) return { ok: false, motivo: "linhas_demais" };

  const indices = new Map<Coluna, number>();
  cabecalho.campos.forEach((nome, i) => {
    const coluna = ColunaCsv.safeParse(normalizarNome(nome));
    if (coluna.success && !indices.has(coluna.data)) indices.set(coluna.data, i);
  });
  const obrigatorias: Coluna[] = ["pedido", "motivo", "data"];
  if (obrigatorias.some((c) => !indices.has(c)) || !(indices.has("variante") || indices.has("sku"))) {
    return { ok: false, motivo: "cabecalho" };
  }

  const linhas: LinhaDevolucao[] = [];
  const erros: ErroDaLinha[] = [];
  for (const { campos, linha } of dados) {
    const lida = lerLinha(campos, indices, linha);
    if ("erro" in lida) erros.push(lida);
    else linhas.push(lida);
  }
  return { ok: true, linhas, erros };
}
