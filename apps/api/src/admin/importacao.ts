// Importação de catálogo pelo painel do Admin tone (RF-902, issue #31): lê o catálogo da Loja com
// `@tone/catalog` (Shopify `products.json` ou Admin API, VTEX, feed Google) e monta o plano do que
// gravar: Linhas da Loja com os Tons (código normalizado em Profundidade e Subtom; Cor de referência
// só quando o catálogo publica o hex), produtos → Linha e Variantes → Tom. A gravação fica em
// `catalogo.ts`; aqui não há banco. A cor do swatch (imagem) é da Curadoria de cor (#32): a API não
// leva o sharp.
import {
  type Buscar,
  type CodigoNormalizado,
  corDoCatalogo,
  ErroDeCatalogo,
  escolherFonte,
  fetchEducado,
  type LinhaPublicada,
  leitorDaMarca,
  montarLinhas,
  normalizarCodigos,
  type OpcoesLinhas,
  type Plataforma,
  type ProdutoBruto,
  type TomPublicado,
} from "@tone/catalog/servidor";

/** De onde ler: uma URL pública (loja, produto ou feed) ou a Admin API da Shopify com o token do app. */
export type FonteDaImportacao = { url: string; plataforma?: Plataforma } | { shop: string; token: string };

export type PedidoDeLeitura = OpcoesLinhas & { fonte: FonteDaImportacao };

export type CatalogoLido = {
  produtosLidos: number;
  linhas: LinhaPublicada[];
  /** Os produtos lidos, por id externo: título e handle do que vira `produtos_loja`. */
  produtos: Map<string, ProdutoBruto>;
  avisos: string[];
  ignorados: string[];
};

/** Lê o catálogo. Lança `ErroDeCatalogo` quando a loja recusa ou não devolve um catálogo. */
export async function lerCatalogo(pedido: PedidoDeLeitura, buscar: Buscar = fetchEducado()): Promise<CatalogoLido> {
  const { fonte, ...opcoes } = pedido;
  const fonteDeCatalogo = await escolherFonte(
    "shop" in fonte
      ? { url: `https://${fonte.shop}`, plataforma: "shopify", token: fonte.token }
      : { url: fonte.url, plataforma: fonte.plataforma },
    buscar,
  );
  const { produtos, avisos } = await fonteDeCatalogo.ler();
  const { linhas, ignorados } = montarLinhas(produtos, fonteDeCatalogo.plataforma, opcoes);
  return {
    produtosLidos: produtos.length,
    linhas,
    produtos: new Map(produtos.map((p) => [p.externoId, p])),
    avisos,
    ignorados,
  };
}

/**
 * URL que a API aceita buscar a pedido do Admin tone: https, com nome de domínio (nada de IP, porta ou
 * `localhost`), para a importação não virar porta para a rede interna do Fly. Não protege de um
 * domínio que resolva para IP interno; quem pede já é Admin tone.
 */
export function urlDeCatalogoAceita(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const host = u.hostname.toLowerCase();
  return (
    u.protocol === "https:" &&
    u.port === "" &&
    u.username === "" &&
    u.password === "" &&
    host.includes(".") &&
    !host.endsWith(".internal") &&
    !host.endsWith(".local") &&
    !host.endsWith("localhost") &&
    !/^[\d.]+$/.test(host) &&
    !host.startsWith("[")
  );
}

export type TomDoPlano = {
  codigo: string;
  nome: string | null;
  ean: string | null;
  posicao: number;
  profundidade: number | null;
  subtom: string | null;
  hex: string | null;
  lab_l: number | null;
  lab_a: number | null;
  lab_b: number | null;
  cor_confianca: number | null;
  swatch_url: string | null;
};

export type LinhaDoPlano = { marca: string; nome: string; tons: TomDoPlano[] };

export type ProdutoDoPlano = {
  externo_id: string;
  handle: string | null;
  titulo: string | null;
  /** A capa da galeria (`ProdutoBruto.imagem`), só https. */
  imagem_url: string | null;
  marca: string;
  linha: string;
};

export type VarianteDoPlano = {
  externo_id: string;
  produto_externo_id: string;
  sku: string | null;
  rotulo: string;
  em_estoque: boolean;
  codigo: string;
};

export type PlanoDeImportacao = {
  linhas: LinhaDoPlano[];
  produtos: ProdutoDoPlano[];
  variantes: VarianteDoPlano[];
  avisos: string[];
};

const MAX_TEXTO = 200;
const cortar = (s: string) => s.trim().slice(0, MAX_TEXTO);
const EAN = /^[0-9]{8,14}$/;
const chaveDaLinha = (marca: string, nome: string) => `${marca.toLowerCase()}\u0000${nome}`;

type TomNormalizado = TomPublicado & CodigoNormalizado;

/** O Tom como a importação grava: Cor de referência só do hex publicado; o swatch fica para a Curadoria. */
function tomDoPlano(tom: TomNormalizado, codigo: string, posicao: number): TomDoPlano {
  const cor = corDoCatalogo(tom.hexPublicado);
  const swatch = tom.imagens.find((i) => /^https:\/\//.test(i.url))?.url ?? null;
  return {
    codigo,
    nome: tom.nome && tom.nome !== tom.codigo ? cortar(tom.nome) : null,
    ean: tom.ean && EAN.test(tom.ean) ? tom.ean : null,
    posicao,
    profundidade: tom.profundidade,
    subtom: tom.subtom,
    hex: cor?.hex ?? null,
    lab_l: cor?.lab.l ?? null,
    lab_a: cor?.lab.a ?? null,
    lab_b: cor?.lab.b ?? null,
    cor_confianca: cor?.confianca ?? null,
    swatch_url: swatch && swatch.length <= 2000 ? swatch : null,
  };
}

function produtoDoPlano(
  bruto: ProdutoBruto | undefined,
  externoId: string,
  marca: string,
  linha: string,
): ProdutoDoPlano {
  return {
    externo_id: externoId,
    handle: bruto?.handle ? cortar(bruto.handle) : null,
    titulo: bruto?.titulo ? cortar(bruto.titulo) : null,
    imagem_url: bruto?.imagem && /^https:\/\//.test(bruto.imagem) && bruto.imagem.length <= 2000 ? bruto.imagem : null,
    marca,
    linha,
  };
}

/**
 * O que gravar. `marcaPadrao` (o nome da Loja) entra quando o catálogo não diz a marca. Duas Linhas
 * com a mesma marca e nome viram uma; dois rótulos com o mesmo código na Linha viram um Tom (o banco
 * só aceita um por código), com aviso; Variante repetida vale a primeira.
 */
export function planoDeImportacao(lido: CatalogoLido, marcaPadrao: string): PlanoDeImportacao {
  const avisos = [...lido.avisos];
  const linhas = new Map<string, LinhaDoPlano & { rotulos: Map<string, string> }>();
  const produtos = new Map<string, ProdutoDoPlano>();
  const variantes = new Map<string, VarianteDoPlano>();

  for (const linhaLida of lido.linhas) {
    const marca = cortar(linhaLida.marca || marcaPadrao) || cortar(marcaPadrao);
    const nome = cortar(linhaLida.nome);
    if (!nome) continue;
    const chave = chaveDaLinha(marca, nome);
    const linha = linhas.get(chave) ?? { marca, nome, tons: [] as TomDoPlano[], rotulos: new Map<string, string>() };
    linhas.set(chave, linha);

    const normalizados = normalizarCodigos(linhaLida.tons, leitorDaMarca(linhaLida.marca, linhaLida.nome));
    for (const tom of normalizados) {
      const codigo = cortar(tom.codigo);
      if (!codigo) continue;
      const jaVisto = linha.rotulos.get(codigo);
      if (jaVisto === undefined) {
        linha.rotulos.set(codigo, tom.rotulo);
        linha.tons.push(tomDoPlano(tom, codigo, linha.tons.length));
      } else if (jaVisto !== tom.rotulo) {
        avisos.push(`${nome}: "${jaVisto}" e "${tom.rotulo}" viraram o mesmo Tom ${codigo}`);
      }

      for (const v of tom.variantes) {
        if (variantes.has(v.externoId)) continue;
        variantes.set(v.externoId, {
          externo_id: v.externoId,
          produto_externo_id: v.produtoExternoId,
          sku: v.sku ? cortar(v.sku) : null,
          rotulo: cortar(tom.rotulo),
          em_estoque: v.disponivel,
          codigo,
        });
        if (!produtos.has(v.produtoExternoId)) {
          produtos.set(
            v.produtoExternoId,
            produtoDoPlano(lido.produtos.get(v.produtoExternoId), v.produtoExternoId, marca, nome),
          );
        }
      }
    }
  }

  return {
    linhas: [...linhas.values()].map(({ rotulos: _, ...l }) => l).filter((l) => l.tons.length > 0),
    produtos: [...produtos.values()],
    variantes: [...variantes.values()],
    avisos,
  };
}

export { ErroDeCatalogo };
