import { isDeepStrictEqual } from "node:util";

export type CasoRelatavel = { id: string; entrada: unknown; esperado: unknown };

function indexar(casos: CasoRelatavel[]): Map<string, CasoRelatavel> {
  const mapa = new Map<string, CasoRelatavel>();
  for (const caso of casos) {
    if (mapa.has(caso.id)) throw new Error(`id_repetido: ${caso.id}`);
    mapa.set(caso.id, caso);
  }
  return mapa;
}

const celula = (valor: unknown) => JSON.stringify(valor).replaceAll("|", "&#124;").replaceAll("`", "&#96;");

/** Diferença de entradas e resultados esperados, sem executar nem regravar o motor. */
export function relatarDiferencas(antes: CasoRelatavel[], depois: CasoRelatavel[]): string {
  const anterior = indexar(antes);
  const atual = indexar(depois);
  const contagem = { incluidos: 0, removidos: 0, alterados: 0 };
  const linhas: string[] = [];
  const ids = [...new Set([...anterior.keys(), ...atual.keys()])].sort();
  for (const id of ids) {
    const a = anterior.get(id);
    const b = atual.get(id);
    if (isDeepStrictEqual(a, b)) continue;
    const estado = !a ? "incluído" : !b ? "removido" : "alterado";
    if (!a) contagem.incluidos++;
    else if (!b) contagem.removidos++;
    else contagem.alterados++;
    linhas.push(`| ${id.replaceAll("|", "&#124;")} | ${estado} | ${a ? celula(a) : "—"} | ${b ? celula(b) : "—"} |`);
  }
  return [
    "## Casos fixos do motor",
    "",
    `${contagem.incluidos} incluído(s), ${contagem.removidos} removido(s), ${contagem.alterados} alterado(s).`,
    "",
    ...(linhas.length
      ? ["| Caso | Mudança | Antes | Depois |", "|---|---|---|---|", ...linhas]
      : ["Nenhum caso alterado."]),
    "",
    "Regressão determinística sobre swatches publicados; não demonstra equivalência física nem Acerto de tom.",
    "",
  ].join("\n");
}
