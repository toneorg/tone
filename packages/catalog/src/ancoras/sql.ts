// pnpm ancoras:sql — gera supabase/semente/ancoras.sql a partir de data/ancoras.
// O SQL carrega a Biblioteca de âncoras (Linhas com loja_id nulo) em marcas, linhas e tons, e pode
// rodar de novo: marca e Linha existentes ficam, Tom existente (mesma Linha e código) é atualizado.
// Não apaga Tom que saiu da semente: um Perfil pode citá-lo como Âncora. Não abre nem fecha
// transação, para caber dentro da de quem o roda (`pnpm db:ancoras`, testes do banco).
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Capas, lerCapas } from "./fotos.ts";
import { lerSemente, PASTA_PADRAO } from "./pasta.ts";
import { type LinhaDaSemente, problemasDaSemente, type TomDaSemente } from "./semente.ts";

export const ARQUIVO_SQL_PADRAO = resolve(import.meta.dirname, "../../../../supabase/semente/ancoras.sql");

/** Literal SQL: texto entre aspas simples (aspas dobradas), número como está, nulo como null. */
function literal(valor: Valor): string {
  if (valor === null) return "null";
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new Error(`número inválido no SQL: ${valor}`);
    return String(valor);
  }
  return `'${valor.replace(/'/g, "''")}'`;
}

const tupla = (valores: Valor[]) => `(${valores.map(literal).join(", ")})`;

type Valor = string | number | null;

/**
 * Cada coluna de `tons` que a semente preenche, com o tipo do cast (em `values`, uma coluna só com
 * null vira text) e de onde vem o valor. Uma lista só: coluna, tipo e valor não desalinham.
 */
const COLUNAS_DO_TOM: ReadonlyArray<{ coluna: string; tipo: string; valor: (t: TomDaSemente) => Valor }> = [
  { coluna: "codigo", tipo: "text", valor: (t) => t.codigo },
  { coluna: "nome", tipo: "text", valor: (t) => t.nome },
  { coluna: "ean", tipo: "text", valor: (t) => t.ean },
  { coluna: "posicao", tipo: "integer", valor: (t) => t.posicao },
  { coluna: "profundidade", tipo: "numeric", valor: (t) => t.profundidade },
  { coluna: "subtom", tipo: "text", valor: (t) => t.subtom },
  { coluna: "lab_l", tipo: "real", valor: (t) => t.cor.lab.l },
  { coluna: "lab_a", tipo: "real", valor: (t) => t.cor.lab.a },
  { coluna: "lab_b", tipo: "real", valor: (t) => t.cor.lab.b },
  { coluna: "hex", tipo: "text", valor: (t) => t.cor.hex },
  { coluna: "cor_origem", tipo: "text", valor: (t) => t.cor.origem },
  { coluna: "cor_confianca", tipo: "numeric", valor: (t) => t.cor.confianca },
  { coluna: "swatch_url", tipo: "text", valor: (t) => t.cor.swatchUrl },
];

function sqlDosTons(linha: LinhaDaSemente): string {
  const linhas = linha.tons.map((t) => `  ${tupla(COLUNAS_DO_TOM.map((c) => c.valor(t)))}`).join(",\n");
  const colunas = COLUNAS_DO_TOM.map((c) => c.coluna).join(", ");
  const select = COLUNAS_DO_TOM.map((c) => `v.${c.coluna}::${c.tipo}`).join(", ");
  const atualiza = COLUNAS_DO_TOM.filter((c) => c.coluna !== "codigo")
    .map((c) => `${c.coluna} = excluded.${c.coluna}`)
    .join(", ");
  return `-- ${linha.marca} ${linha.nome}: ${linha.tons.length} Tons
insert into public.tons (linha_id, ${colunas})
select l.id, ${select}
from (values
${linhas}
) as v (${colunas})
join public.linhas l on l.loja_id is null and l.nome = ${literal(linha.nome)}
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower(${literal(linha.marca)})
on conflict (linha_id, codigo) do update set ${atualiza}
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);`;
}

/** A capa de cada Linha (`pnpm ancoras:fotos`, G37) em `linhas.imagem_url`; sem capa, nada muda. */
function sqlDasCapas(linhas: LinhaDaSemente[], capas: Capas): string {
  const comCapa = linhas.flatMap((l) => {
    const capa = capas[l.slug];
    return capa ? [{ l, url: capa.url }] : [];
  });
  if (comCapa.length === 0) return "";
  return `
-- Capas das embalagens (G37): o Widget só mostra quando a Loja liga "fotos das âncoras".
update public.linhas l set imagem_url = v.url
from (values
${comCapa.map(({ l, url }) => `  ${tupla([l.marca, l.nome, url])}`).join(",\n")}
) as v (marca, nome, url), public.marcas m
where l.loja_id is null and l.nome = v.nome and m.id = l.marca_id and lower(m.nome) = lower(v.marca)
  and l.imagem_url is distinct from v.url;
`;
}

/** O SQL inteiro da semente, determinístico (mesma semente, mesmo texto). */
export function gerarSql(linhas: LinhaDaSemente[], capas: Capas = {}): string {
  const marcas = [...new Set(linhas.map((l) => l.marca))];
  const tons = linhas.reduce((n, l) => n + l.tons.length, 0);
  return `-- Biblioteca de âncoras: ${linhas.length} Linhas, ${tons} Tons, de data/ancoras (issue #12).
-- Gerado por \`pnpm ancoras:sql\`; não edite à mão. Carregue com \`pnpm db:ancoras\`.

insert into public.marcas (nome) values
${marcas.map((m) => `  ${tupla([m])}`).join(",\n")}
on conflict ((lower(nome))) do nothing;

insert into public.linhas (marca_id, nome, loja_id, ativa)
select m.id, v.nome, null, false
from (values
${linhas.map((l) => `  ${tupla([l.marca, l.nome])}`).join(",\n")}
) as v (marca, nome)
join public.marcas m on lower(m.nome) = lower(v.marca)
on conflict (loja_id, marca_id, nome) do nothing;

${linhas.map(sqlDosTons).join("\n\n")}
${sqlDasCapas(linhas, capas)}`;
}

function principal(): void {
  const semente = lerSemente(PASTA_PADRAO);
  const problemas = problemasDaSemente(semente);
  if (problemas.length) {
    console.error(`a semente tem problemas; rode \`pnpm ancoras:validar\`:\n${problemas.join("\n")}`);
    process.exitCode = 1;
    return;
  }
  writeFileSync(ARQUIVO_SQL_PADRAO, gerarSql(semente.linhas, lerCapas(PASTA_PADRAO)));
  console.error(`${ARQUIVO_SQL_PADRAO}: ${semente.linhas.length} Linhas`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) principal();
