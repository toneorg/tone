// Do catálogo bruto às Linhas e Tons para revisão. As lojas modelam os Tons de dois jeitos:
//  - "variante": um produto, cada Tom é uma variante / SKU (Vizzela, Mari Maria, Época);
//  - "produto": um produto por Tom, com o código no título (Dailus, alguns SKUs da Época).
// Origem: toneorg/widget@542cd9e:server/catalog/normalize.ts (selectShades, os dois modelos).
import { comecoComum, semAcento } from "./texto.ts";
import type { LinhaPublicada, Plataforma, ProdutoBruto, TomPublicado, Variante, VarianteBruta } from "./tipos.ts";

export interface OpcoesLinhas {
  /**
   * Expressão casada com o título do produto (sem diferenciar maiúsculas). Sem ela, vale
   * `pareceBase`, que pede mais de um Tom por produto: com `tonsPorProduto`, informe o título.
   */
  titulo?: string;
  /** Cada Tom é um produto; todos os produtos que o título casa formam uma Linha só. */
  tonsPorProduto?: boolean;
  /** Expressão cujo primeiro grupo é o código do Tom no título do produto (com `tonsPorProduto`). */
  codigo?: string;
  /** Nome da Linha montada com `tonsPorProduto`; sem ele, o começo comum dos títulos. */
  nome?: string;
}

export interface LinhasMontadas {
  linhas: LinhaPublicada[];
  ignorados: string[];
}

const BASE = /\bbase\b|\bfoundation\b|\b[bc]{2} ?cream\b|\bskin tint\b/;
const NAO_BASE = /\bpincel\b|\besponja\b|\besmalte\b|\bkit\b|\bfixador\b|\bdemaquilante\b|\bbatom\b/;

/** Um produto que parece base de maquiagem, com mais de um Tom. Primeira peneira; quem revisa é o Admin tone. */
export function pareceBase(produto: ProdutoBruto): boolean {
  const texto = semAcento(`${produto.titulo} ${produto.tipo}`);
  const tons = new Set(produto.variantes.map((v) => v.rotuloTom));
  return tons.size > 1 && BASE.test(texto) && !NAO_BASE.test(semAcento(produto.titulo));
}

/**
 * "01 - Magnólia" e "Cor 01 - Bege" separam código e nome. O código antes do
 * traço contém um número: em "C-01" (Fran) o traço é do próprio código.
 */
export function separarRotulo(rotulo: string): { codigo: string; nome: string } {
  const partes = /^(.*?\d\S*?)\s*[-–—]\s*(.+)$/.exec(rotulo.trim());
  if (partes?.[1] && partes[2]) return { codigo: partes[1], nome: partes[2].trim() };
  return { codigo: rotulo.trim(), nome: rotulo.trim() };
}

/** Uma variante do catálogo com o rótulo do Tom que ela vende. */
interface EntradaDeTom {
  rotulo: string;
  produto: ProdutoBruto;
  variante: VarianteBruta;
}

const paraVariante = ({ produto, variante }: EntradaDeTom): Variante => ({
  externoId: variante.externoId,
  produtoExternoId: produto.externoId,
  sku: variante.sku,
  ean: variante.ean,
  disponivel: variante.disponivel,
  precoCentavos: variante.precoCentavos,
  url: variante.url,
});

/** Variantes do mesmo Tom (tamanhos, kits) viram um Tom só, com todas elas. */
function tonsDasVariantes(entradas: EntradaDeTom[]): TomPublicado[] {
  const porRotulo = new Map<string, TomPublicado>();
  for (const entrada of entradas) {
    const { rotulo, variante } = entrada;
    const chave = semAcento(rotulo).replace(/\s+/g, " ");
    let tom = porRotulo.get(chave);
    if (!tom) {
      tom = { ...separarRotulo(rotulo), rotulo, ean: null, imagens: [], hexPublicado: null, variantes: [] };
      porRotulo.set(chave, tom);
    }
    tom.ean ??= variante.ean;
    tom.hexPublicado ??= variante.hexPublicado;
    for (const imagem of variante.imagens) if (!tom.imagens.some((i) => i.url === imagem.url)) tom.imagens.push(imagem);
    tom.variantes.push(paraVariante(entrada));
  }
  return [...porRotulo.values()];
}

function linhaPorProduto(produtos: ProdutoBruto[], plataforma: Plataforma, opcoes: OpcoesLinhas): LinhasMontadas {
  const codigo = opcoes.codigo ? new RegExp(opcoes.codigo, "i") : null;
  const ignorados: string[] = [];
  const entradas: EntradaDeTom[] = [];
  for (const produto of produtos) {
    const rotulo = codigo ? codigo.exec(produto.titulo)?.[1]?.trim() : produto.titulo;
    // Todas as variantes do produto (tamanhos, kits) são do mesmo Tom.
    if (rotulo && produto.variantes.length > 0) {
      for (const variante of produto.variantes) entradas.push({ rotulo, produto, variante });
    } else ignorados.push(produto.titulo);
  }
  if (entradas.length === 0) return { linhas: [], ignorados };
  const primeiro = entradas[0]?.produto;
  return {
    linhas: [
      {
        nome: opcoes.nome ?? comecoComum(entradas.map((e) => e.produto.titulo)),
        marca: primeiro?.marca ?? null,
        plataforma,
        url: primeiro?.url ?? "",
        produtoExternoIds: [...new Set(entradas.map((e) => e.produto.externoId))],
        tons: tonsDasVariantes(entradas),
      },
    ],
    ignorados,
  };
}

const linhaDaVariante = (produto: ProdutoBruto, plataforma: Plataforma): LinhaPublicada => ({
  nome: produto.titulo,
  marca: produto.marca,
  plataforma,
  url: produto.url,
  produtoExternoIds: [produto.externoId],
  tons: tonsDasVariantes(produto.variantes.map((variante) => ({ rotulo: variante.rotuloTom, produto, variante }))),
});

/** As Linhas do catálogo, na ordem da loja. */
export function montarLinhas(
  produtos: ProdutoBruto[],
  plataforma: Plataforma,
  opcoes: OpcoesLinhas = {},
): LinhasMontadas {
  const titulo = opcoes.titulo ? new RegExp(opcoes.titulo, "i") : null;
  const escolhidos = produtos.filter((p) => (titulo ? titulo.test(p.titulo) : pareceBase(p)));
  if (opcoes.tonsPorProduto) return linhaPorProduto(escolhidos, plataforma, opcoes);
  return { linhas: escolhidos.map((p) => linhaDaVariante(p, plataforma)), ignorados: [] };
}
