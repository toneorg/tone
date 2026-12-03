// O catálogo da Loja `demo` (issue #34): a loja de beleza fictícia de heytone.app/demo. As Linhas são de
// uma marca inventada, "Olmé", com os Tons (código, posição, Profundidade, Subtom e Cor de referência)
// copiados de Linhas de `data/ancoras`. Nada da marca real vai junto: sem EAN, sem foto de swatch e sem
// nome do Tom (o Widget mostra só o código, e não "215N 215N"), só a cor. Os ids de produto e de Variante imitam os numéricos da Shopify e são os mesmos que a página
// do site usa (`toneorg/web`, `src/demo/catalogo.ts`): mudar aqui é mudar lá.
import type { LinhaDaAncora, LojaDev, ProdutoNaShopify } from "../loja-dev/sql.ts";

export const LOJA_DEMO: LojaDev = {
  slug: "demo",
  nome: "Olmé (loja fictícia da demonstração em heytone.app/demo)",
  // Só o site de produção: o preview da Vercel não emoldura o Widget nem chama a API.
  dominios: ["heytone.app", "www.heytone.app"],
  // Na demonstração ninguém pode cair no Grupo de controle e não ver nada.
  controlePct: 0,
  status: "ativa",
};

export const MARCA_DEMO = "Olmé";

type ProdutoDaDemo = {
  /** Linha de `data/ancoras` de onde vêm os Tons. */
  ancora: string;
  /** Nome da Linha na marca fictícia. */
  nome: string;
  handle: string;
  /** Id do produto; a Variante do Tom na posição `p` é `externoId * 1000 + p + 1`. */
  externoId: number;
};

export const PRODUTOS_DA_DEMO: readonly ProdutoDaDemo[] = [
  { ancora: "vult-iconic-matte", nome: "Veludo Matte", handle: "base-veludo-matte", externoId: 900001 },
  { ancora: "lancome-teint-idole-ultra-wear", nome: "Longa Duração", handle: "base-longa-duracao", externoId: 900002 },
  { ancora: "guerlain-terracotta-le-teint", nome: "Pele de Seda", handle: "base-pele-de-seda", externoId: 900003 },
];

/** A Linha de `data/ancoras` com o nome da marca fictícia e sem o que identifica o produto real. */
export function linhaFicticia(origem: LinhaDaAncora, nome: string): LinhaDaAncora {
  return {
    slug: `demo-${origem.slug}`,
    marca: MARCA_DEMO,
    nome,
    tons: origem.tons.map((t) => ({
      codigo: t.codigo,
      nome: null,
      ean: null,
      posicao: t.posicao,
      profundidade: t.profundidade,
      subtom: t.subtom,
      cor: { ...t.cor, swatchUrl: null },
    })),
  };
}

/** Produto → Linha e Variante → Tom da Loja `demo`, todas as Variantes em estoque. */
export function produtosDaDemo(lerAncora: (slug: string) => LinhaDaAncora): ProdutoNaShopify[] {
  return PRODUTOS_DA_DEMO.map((p) => {
    const linha = linhaFicticia(lerAncora(p.ancora), p.nome);
    return {
      linha,
      externoId: String(p.externoId),
      handle: p.handle,
      titulo: `Base ${MARCA_DEMO} ${p.nome}`,
      variantes: linha.tons.map((t) => ({
        externoId: String(p.externoId * 1000 + t.posicao + 1),
        sku: `${p.handle}-${t.codigo}`,
        codigo: t.codigo,
        emEstoque: true,
      })),
    };
  });
}
