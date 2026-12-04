// SQL que registra a Loja de desenvolvimento no banco: a Loja, as Linhas dela (cópias de Linhas de
// `data/ancoras`, com Tons e Cor de referência), produto → Linha e Variante → Tom, e as Linhas da
// Biblioteca de âncoras que a demonstração usa como Âncora. Cada instrução só grava o que difere do
// banco (`is distinct from`): rodar de novo não muda nenhuma linha.

/** Tom como está em `data/ancoras/<slug>.json` (só o que o banco guarda). */
export type TomDaAncora = {
  codigo: string;
  nome: string | null;
  ean: string | null;
  posicao: number;
  profundidade: number | null;
  subtom: string | null;
  cor: {
    hex: string;
    lab: { l: number; a: number; b: number };
    origem: string;
    confianca: number;
    swatchUrl: string | null;
  };
  /** Página pública de onde o Tom foi coletado (só a vitrine da loja-dev usa, para a foto). */
  fonte?: { url: string };
};

export type LinhaDaAncora = { slug: string; marca: string; nome: string; tons: TomDaAncora[] };

/**
 * A Loja como entra em `lojas`. `dominios` são os hosts aceitos no CORS e no `frame-ancestors` do Widget;
 * `status`, quando dito, é imposto a cada execução (sem ele, a Loja nova nasce em Onboarding e o status
 * de uma Loja que já existe não muda). O loader serve Lojas em Onboarding e ativas.
 */
export type LojaDev = {
  slug: string;
  nome: string;
  dominios: string[];
  controlePct: number;
  status?: "onboarding" | "ativa";
};

/** Produto criado na Shopify, já com os ids numéricos que o loader vê (`ShopifyAnalytics.meta`). */
export type ProdutoNaShopify = {
  linha: LinhaDaAncora;
  externoId: string;
  handle: string;
  titulo: string;
  variantes: { externoId: string; sku: string | null; codigo: string; emEstoque: boolean }[];
};

type Valor = string | number | boolean | null;

export function literal(valor: Valor): string {
  if (valor === null) return "null";
  if (typeof valor === "boolean") return String(valor);
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new Error(`número inválido no SQL: ${valor}`);
    return String(valor);
  }
  return `'${valor.replace(/'/g, "''")}'`;
}

const tupla = (valores: Valor[]) => `(${valores.map(literal).join(", ")})`;
const valores = (linhas: Valor[][]) => linhas.map((l) => `  ${tupla(l)}`).join(",\n");

/** `set a = excluded.a, …` só quando alguma coluna difere: sem isso o upsert reescreve a linha. */
function atualizarSeDiferente(tabela: string, colunas: string[]): string {
  const set = colunas.map((c) => `${c} = excluded.${c}`).join(", ");
  const atual = colunas.map((c) => `${tabela}.${c}`).join(", ");
  const novo = colunas.map((c) => `excluded.${c}`).join(", ");
  return `do update set ${set}\n  where (${atual}) is distinct from (${novo})`;
}

const COLUNAS_DO_TOM: ReadonlyArray<{ coluna: string; tipo: string; valor: (t: TomDaAncora) => Valor }> = [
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

const lojaPorSlug = (loja: LojaDev) => `(select id from public.lojas where slug = ${literal(loja.slug)})`;

/** A Linha da Loja com essa marca e nome (alias `l`). */
const linhaDaLoja = (loja: LojaDev, linha: LinhaDaAncora) => `public.linhas l
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower(${literal(linha.marca)})
where l.loja_id = ${lojaPorSlug(loja)} and l.nome = ${literal(linha.nome)}`;

function sqlDaLoja(loja: LojaDev): string {
  const comStatus = loja.status !== undefined;
  const colunas = ["nome", "dominios", "plataforma", "controle_pct", ...(comStatus ? ["status"] : [])];
  const dominios = `array[${loja.dominios.map(literal).join(", ")}]::text[]`;
  const status = comStatus ? `, ${literal(loja.status ?? null)}` : "";
  return `insert into public.lojas (slug, ${colunas.join(", ")})
values (${literal(loja.slug)}, ${literal(loja.nome)}, ${dominios}, 'shopify', ${literal(loja.controlePct)}${status})
on conflict (slug) ${atualizarSeDiferente("lojas", colunas)};`;
}

function sqlDasLinhas(loja: LojaDev, linhas: LinhaDaAncora[]): string {
  const marcas = [...new Set(linhas.map((l) => l.marca))];
  return `insert into public.marcas (nome) values
${valores(marcas.map((m) => [m]))}
on conflict ((lower(nome))) do nothing;

insert into public.linhas (marca_id, nome, loja_id, ativa)
select m.id, v.nome, ${lojaPorSlug(loja)}, true
from (values
${valores(linhas.map((l) => [l.marca, l.nome]))}
) as v (marca, nome)
join public.marcas m on lower(m.nome) = lower(v.marca)
on conflict (loja_id, marca_id, nome) do update set ativa = true where not linhas.ativa;`;
}

function sqlDosTons(loja: LojaDev, linha: LinhaDaAncora): string {
  const colunas = COLUNAS_DO_TOM.map((c) => c.coluna);
  const select = COLUNAS_DO_TOM.map((c) => `v.${c.coluna}::${c.tipo}`).join(", ");
  return `-- ${linha.marca} ${linha.nome}: ${linha.tons.length} Tons
insert into public.tons (linha_id, ${colunas.join(", ")})
select l.id, ${select}
from (values
${valores(linha.tons.map((t) => COLUNAS_DO_TOM.map((c) => c.valor(t))))}
) as v (${colunas.join(", ")})
cross join ${linhaDaLoja(loja, linha)}
on conflict (linha_id, codigo) ${atualizarSeDiferente("tons", colunas.slice(1))};`;
}

function sqlDoProduto(loja: LojaDev, p: ProdutoNaShopify): string {
  return `-- ${p.handle}: ${p.variantes.length} Variantes
insert into public.produtos_loja (loja_id, externo_id, handle, titulo, linha_id)
select l.loja_id, ${literal(p.externoId)}, ${literal(p.handle)}, ${literal(p.titulo)}, l.id
from ${linhaDaLoja(loja, p.linha)}
on conflict (loja_id, externo_id) ${atualizarSeDiferente("produtos_loja", ["handle", "titulo", "linha_id"])};

insert into public.variantes_loja (loja_id, externo_id, sku, produto_id, tom_id, em_estoque)
select p.loja_id, v.externo_id, v.sku, p.id, t.id, v.em_estoque
from (values
${valores(p.variantes.map((v) => [v.externoId, v.sku, v.codigo, v.emEstoque]))}
) as v (externo_id, sku, codigo, em_estoque)
join public.produtos_loja p on p.loja_id = ${lojaPorSlug(loja)} and p.externo_id = ${literal(p.externoId)}
join public.tons t on t.linha_id = p.linha_id and t.codigo = v.codigo
on conflict (loja_id, externo_id) ${atualizarSeDiferente("variantes_loja", ["sku", "produto_id", "tom_id", "em_estoque"])};`;
}

/** Linhas da Biblioteca de âncoras que entram em uso antes da Curadoria de cor, só para a demonstração. */
function sqlDaBiblioteca(ativas: { marca: string; nome: string }[]): string {
  if (ativas.length === 0) return "";
  return `update public.linhas l set ativa = true
from public.marcas m, (values
${valores(ativas.map((a) => [a.marca, a.nome]))}
) as v (marca, nome)
where l.loja_id is null and not l.ativa and m.id = l.marca_id and lower(m.nome) = lower(v.marca) and l.nome = v.nome;`;
}

/** O que ficou no banco, para o relatório (última instrução: o `remoto.ts` devolve as linhas dela). */
function sqlDoRelatorio(loja: LojaDev): string {
  return `select lj.id as loja_id, lj.slug, lj.status, lj.dominios, lj.controle_pct,
  p.handle, l.nome as linha, l.ativa,
  (select count(*) from public.tons t where t.linha_id = l.id)::int as tons,
  (select count(*) from public.variantes_loja v where v.produto_id = p.id and v.tom_id is not null)::int as variantes,
  (select count(*) from public.variantes_loja v where v.produto_id = p.id and not v.em_estoque)::int as sem_estoque,
  (select count(*) from public.linhas b where b.loja_id is null)::int as biblioteca,
  (select count(*) from public.linhas b where b.loja_id is null and b.ativa)::int as biblioteca_ativas
from public.lojas lj
left join public.produtos_loja p on p.loja_id = lj.id
left join public.linhas l on l.id = p.linha_id
where lj.slug = ${literal(loja.slug)}
order by p.handle;`;
}

export function sqlDaLojaDev(entrada: {
  loja: LojaDev;
  produtos: ProdutoNaShopify[];
  bibliotecaAtiva: { marca: string; nome: string }[];
}): string {
  const { loja, produtos, bibliotecaAtiva } = entrada;
  const linhas = produtos.map((p) => p.linha);
  return [
    sqlDaLoja(loja),
    sqlDasLinhas(loja, linhas),
    ...linhas.map((l) => sqlDosTons(loja, l)),
    ...produtos.map((p) => sqlDoProduto(loja, p)),
    sqlDaBiblioteca(bibliotecaAtiva),
    sqlDoRelatorio(loja),
  ]
    .filter(Boolean)
    .join("\n\n");
}
