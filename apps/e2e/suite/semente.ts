// O catálogo da Loja da suíte: duas Linhas da Loja com um produto cada (uma Variante por Tom, ids
// numéricos como os da Shopify) e uma Linha da Biblioteca de âncoras. A Âncora tem a mesma Cor de
// referência do Tom 130 da Base Matte, então a Recomendação por ela é conhecida.
// `controle_pct = 50`: cada teste escolhe um id de Visitante cujo sorteio cai no grupo que ele quer.
import type { Sql } from "postgres";
import { LOJA_URL } from "./ambiente.ts";

const id = (prefixo: string, n: number) =>
  `00000000-0000-4000-8000-${prefixo}${String(n).padStart(12 - prefixo.length, "0")}`;

export const LOJA = { id: id("e", 1), slug: "loja-e2e", nome: "Loja E2E", controlePct: 50 } as const;

export type Produto = {
  externoId: string;
  handle: string;
  titulo: string;
  linha: string;
  /** Tom → Variante (`externo_id`). */
  tons: { id: string; codigo: string; nome: string; l: number; variante: string }[];
};

const tons = (linha: number, ls: number[], varianteBase: number) =>
  ls.map((l, i) => ({
    id: id(`f${linha}`, i + 1),
    codigo: String(110 + i * 10),
    nome: `Bege ${i + 1}`,
    l,
    variante: String(varianteBase + i + 1),
  }));

export const MATTE: Produto = {
  externoId: "7001",
  handle: "base-matte",
  titulo: "Base Matte",
  linha: id("d", 1),
  tons: tons(1, [80, 75, 70, 65, 60, 55], 41000),
};

export const GLOW: Produto = {
  externoId: "7002",
  handle: "base-glow",
  titulo: "Base Glow",
  linha: id("d", 2),
  tons: tons(2, [82, 77, 72, 67, 62, 57], 42000),
};

export const PRODUTOS = [MATTE, GLOW];

/** A Âncora "Pele Perfeita N20", igual ao Tom 130 da Base Matte. */
export const ANCORA = {
  linha: id("d", 9),
  linhaNome: "Pele Perfeita",
  marca: "Âncora Cosméticos",
  tom: { id: id("f9", 1), codigo: "N20", nome: "Bege Claro", l: 70 },
};
export const TOM_ESPERADO = MATTE.tons[2] as Produto["tons"][number];

const cor = (l: number) => ({
  lab_l: l,
  lab_a: 12,
  lab_b: 22,
  hex: "#c8a080",
  cor_origem: "swatch",
  cor_confianca: 0.9,
});

export async function semear(sql: Sql): Promise<void> {
  await sql`
    insert into public.lojas (id, slug, nome, dominios, plataforma, status, controle_pct)
    values (${LOJA.id}, ${LOJA.slug}, ${LOJA.nome}, ${[new URL(LOJA_URL).hostname]}, 'shopify', 'ativa', ${LOJA.controlePct})`;
  const [marca] = await sql`insert into public.marcas (nome) values ('Marca E2E') returning id`;
  const [marcaAncora] = await sql`insert into public.marcas (nome) values (${ANCORA.marca}) returning id`;
  await sql`
    insert into public.linhas (id, marca_id, nome, loja_id, ativa) values
      (${MATTE.linha}, ${marca?.id}, ${MATTE.titulo}, ${LOJA.id}, true),
      (${GLOW.linha}, ${marca?.id}, ${GLOW.titulo}, ${LOJA.id}, true),
      (${ANCORA.linha}, ${marcaAncora?.id}, ${ANCORA.linhaNome}, null, true)`;

  const linhasDeTons = PRODUTOS.flatMap((p) =>
    p.tons.map((t, i) => ({
      id: t.id,
      linha_id: p.linha,
      codigo: t.codigo,
      nome: t.nome,
      posicao: i + 1,
      subtom: i % 2 ? "neutro" : "quente",
      ...cor(t.l),
    })),
  );
  const t = ANCORA.tom;
  linhasDeTons.push({
    id: t.id,
    linha_id: ANCORA.linha,
    codigo: t.codigo,
    nome: t.nome,
    posicao: 1,
    subtom: "quente",
    ...cor(t.l),
  });
  await sql`insert into public.tons ${sql(linhasDeTons)}`;

  for (const p of PRODUTOS) {
    const [produto] = await sql`
      insert into public.produtos_loja (loja_id, externo_id, handle, titulo, linha_id)
      values (${LOJA.id}, ${p.externoId}, ${p.handle}, ${p.titulo}, ${p.linha}) returning id`;
    const variantes = p.tons.map((tom) => ({
      loja_id: LOJA.id,
      externo_id: tom.variante,
      sku: `${p.handle}-${tom.codigo}`,
      produto_id: produto?.id,
      tom_id: tom.id,
      em_estoque: true,
    }));
    await sql`insert into public.variantes_loja ${sql(variantes)}`;
  }
}
