// Contratos da ferramenta do Admin tone no painel (RF-901, RF-902, issue #31): Lojas, configuração do
// script, importação de catálogo e mapeamento produto → Linha, Variante → Tom. Rotas em
// `/v1/painel/admin/*`, só para quem está em `admins_tone` (Lojista recebe 403).
import { z } from "zod";
import { SlugLoja } from "./api.ts";
import type { PlataformaDaLoja } from "./loader.ts";
import { StatusLoja } from "./painel.ts";
import { POSICOES_DO_BOTAO } from "./tema.ts";

/** Slug da Loja de demonstração (heytone.app/demo): fica fora de toda soma entre Lojas. */
export const SLUG_DEMO = "demo";

/** Plataformas da coluna `lojas.plataforma` (o tipo `PlataformaDaLoja` de `./loader.ts`). */
export const PlataformaNoAdmin = z.enum([
  "shopify",
  "vtex",
  "woocommerce",
  "outra",
]) satisfies z.ZodType<PlataformaDaLoja>;

/** Host aceito no CORS e no `frame-ancestors` do Widget: só o nome, sem esquema, porta ou caminho. */
export const DominioDaLoja = z
  .string()
  .trim()
  .toLowerCase()
  .max(253)
  .regex(/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/);

/** Seletor CSS que o loader usa na página da Loja (`lojas.seletores`); vazio = padrão do loader. */
const Seletor = z.string().trim().max(200);

/** `lojas.seletores`, como em `SeletoresDaLoja` (`./loader.ts`). */
export const SeletoresDoAdmin = z
  .object({
    botao: Seletor.optional(),
    posicao: z.enum(POSICOES_DO_BOTAO).optional(),
    produto: Seletor.optional(),
  })
  .strict();
export type SeletoresDoAdmin = z.infer<typeof SeletoresDoAdmin>;

/**
 * O que o Admin tone configura numa Loja. A Aparência (cores, fonte, textos) é da seção da Loja
 * (#30); aqui fica o que muda o script e a medição.
 */
export const ConfigDaLoja = z
  .object({
    nome: z.string().trim().min(1).max(120),
    dominios: z.array(DominioDaLoja).max(20),
    plataforma: PlataformaNoAdmin,
    /** Fração de Visitantes no Grupo de controle (ADR 0006). */
    controle_pct: z.number().int().min(0).max(50),
    /** Nome da Faixa contratada (`piloto` no Piloto). */
    faixa: z.string().trim().min(1).max(40),
    /** Teto de Recomendações cobradas no mês; `null` = sem teto (Piloto). */
    faixa_teto: z.number().int().positive().max(100_000_000).nullable(),
    seletores: SeletoresDoAdmin,
    status: StatusLoja,
  })
  .strict();
export type ConfigDaLoja = z.infer<typeof ConfigDaLoja>;

/** `POST /v1/painel/admin/lojas`: a Loja nasce em Onboarding, sem catálogo. */
export const CorpoNovaLoja = ConfigDaLoja.omit({ status: true }).extend({ slug: SlugLoja }).strict();
export type CorpoNovaLoja = z.infer<typeof CorpoNovaLoja>;

/** Uma Loja na lista do Admin tone. */
export const LojaDoAdmin = z.object({
  slug: SlugLoja,
  nome: z.string(),
  status: StatusLoja,
  plataforma: PlataformaNoAdmin,
  controle_pct: z.number().int(),
  faixa: z.string(),
  /** Produtos mapeados para uma Linha ativa: com zero, o Botão não aparece em lugar nenhum. */
  produtos_no_ar: z.number().int().min(0),
  /** A Loja de demonstração (`SLUG_DEMO`), que não entra no resumo. */
  demo: z.boolean(),
});
export type LojaDoAdmin = z.infer<typeof LojaDoAdmin>;

/** `GET /v1/painel/admin/lojas`: todas as Lojas, por nome; o resumo deixa a Loja `demo` de fora. */
export const RespostaLojasDoAdmin = z.object({
  lojas: z.array(LojaDoAdmin),
  resumo: z.record(StatusLoja, z.number().int().min(0)),
});
export type RespostaLojasDoAdmin = z.infer<typeof RespostaLojasDoAdmin>;

/** `POST /v1/painel/admin/lojas` → 201. */
export const RespostaNovaLoja = z.object({ slug: SlugLoja });
export type RespostaNovaLoja = z.infer<typeof RespostaNovaLoja>;

/** Contagens do catálogo de uma Loja, para saber o que falta antes de publicar. */
export const ResumoDoCatalogo = z.object({
  linhas: z.number().int().min(0),
  linhas_ativas: z.number().int().min(0),
  tons: z.number().int().min(0),
  tons_com_cor: z.number().int().min(0),
  produtos: z.number().int().min(0),
  produtos_no_ar: z.number().int().min(0),
  variantes: z.number().int().min(0),
  variantes_mapeadas: z.number().int().min(0),
});
export type ResumoDoCatalogo = z.infer<typeof ResumoDoCatalogo>;

/** Instalação do app Shopify, quando houver. */
export const InstalacaoShopify = z.object({
  shop: z.string(),
  instalado: z.boolean(),
  /** O refresh token venceu ou foi recusado: a Admin API para até o Lojista abrir o app de novo. */
  reautorizar: z.boolean(),
});
export type InstalacaoShopify = z.infer<typeof InstalacaoShopify>;

/** `GET /v1/painel/admin/config?loja=` (e a resposta do `PUT`). */
export const RespostaConfigDaLoja = z.object({
  slug: SlugLoja,
  config: ConfigDaLoja,
  /** `<script async src>` que a tone cola no tema fora da Shopify; `null` sem URL pública da API. */
  script: z.url().nullable(),
  shopify: InstalacaoShopify.nullable(),
  catalogo: ResumoDoCatalogo,
});
export type RespostaConfigDaLoja = z.infer<typeof RespostaConfigDaLoja>;

/** Opções de leitura do catálogo (as mesmas do `pnpm --filter @tone/catalog import`). */
const OpcoesDeLeitura = {
  /** Expressão casada com o título do produto; sem ela, o importador escolhe o que parece base. */
  titulo: z.string().trim().min(1).max(200).optional(),
  /** Cada Tom é um produto; todos os que o título casa formam uma Linha. */
  tons_por_produto: z.boolean().optional(),
  /** Com `tons_por_produto`: expressão cujo primeiro grupo é o código do Tom no título. */
  codigo: z.string().trim().min(1).max(200).optional(),
  /** Com `tons_por_produto`: nome da Linha montada. */
  nome: z.string().trim().min(1).max(120).optional(),
};

/**
 * `POST /v1/painel/admin/catalogo/importacao?loja=`. `url`: a loja, um produto ou o feed XML, pela
 * internet (Shopify `products.json`, VTEX, feed Google). `shopify_admin`: a Admin API da Shopify com
 * o token do app instalado na Loja.
 */
export const CorpoImportacaoDeCatalogo = z.discriminatedUnion("fonte", [
  z
    .object({
      fonte: z.literal("url"),
      url: z.url({ protocol: /^https$/ }).max(2000),
      plataforma: z.enum(["shopify", "vtex", "feed"]).optional(),
      ...OpcoesDeLeitura,
    })
    .strict(),
  z.object({ fonte: z.literal("shopify_admin"), ...OpcoesDeLeitura }).strict(),
]);
export type CorpoImportacaoDeCatalogo = z.infer<typeof CorpoImportacaoDeCatalogo>;

const Contagem = z.object({ total: z.number().int().min(0), novos: z.number().int().min(0) });

/**
 * Resultado da importação. Importar de novo não desfaz o trabalho do Admin tone: Tom que já existe só
 * ganha o que faltava; produto e Variante que já existem atualizam título, SKU, rótulo e estoque, mas
 * mantêm a Linha e o Tom (o mapeamento automático vale só para o que é novo). Linha nova nasce
 * inativa (sem Botão) até ser ligada.
 */
export const RespostaImportacaoDeCatalogo = z.object({
  produtos_lidos: z.number().int().min(0),
  linhas: Contagem,
  tons: Contagem,
  produtos: Contagem,
  variantes: Contagem,
  /** O que a leitura deixou de fora ou juntou (limite de páginas, código repetido na Linha). */
  avisos: z.array(z.string()),
  /** Títulos que o filtro casou e não viraram Tom. */
  ignorados: z.array(z.string()),
});
export type RespostaImportacaoDeCatalogo = z.infer<typeof RespostaImportacaoDeCatalogo>;

export const TomDoCatalogo = z.object({
  id: z.uuid(),
  codigo: z.string(),
  nome: z.string().nullable(),
  /** Tem Cor de referência (sem ela, o Tom não entra na Recomendação). */
  com_cor: z.boolean(),
  hex: z.string().nullable(),
});
export type TomDoCatalogo = z.infer<typeof TomDoCatalogo>;

export const LinhaDoCatalogo = z.object({
  id: z.uuid(),
  nome: z.string(),
  marca: z.string(),
  ativa: z.boolean(),
  tons: z.array(TomDoCatalogo),
});
export type LinhaDoCatalogo = z.infer<typeof LinhaDoCatalogo>;

export const VarianteDoCatalogo = z.object({
  id: z.uuid(),
  externo_id: z.string(),
  sku: z.string().nullable(),
  /** O nome do Tom como a Loja mostra ("01 - Magnólia"), quando veio da importação. */
  rotulo: z.string().nullable(),
  tom: z.uuid().nullable(),
  em_estoque: z.boolean(),
});
export type VarianteDoCatalogo = z.infer<typeof VarianteDoCatalogo>;

export const ProdutoDoCatalogo = z.object({
  id: z.uuid(),
  externo_id: z.string(),
  handle: z.string().nullable(),
  titulo: z.string().nullable(),
  linha: z.uuid().nullable(),
  variantes: z.array(VarianteDoCatalogo),
});
export type ProdutoDoCatalogo = z.infer<typeof ProdutoDoCatalogo>;

/** `GET /v1/painel/admin/catalogo?loja=`: Linhas da Loja com os Tons, e produtos com as Variantes. */
export const RespostaCatalogo = z.object({
  linhas: z.array(LinhaDoCatalogo),
  produtos: z.array(ProdutoDoCatalogo),
});
export type RespostaCatalogo = z.infer<typeof RespostaCatalogo>;

/**
 * `PUT /v1/painel/admin/produtos/{id}?loja=`: a Linha do produto e o Tom de cada Variante dele. Os
 * Tons são da Linha escolhida; sem Linha, as Variantes ficam sem Tom.
 */
export const CorpoMapeamento = z
  .object({
    linha: z.uuid().nullable(),
    variantes: z.array(z.object({ id: z.uuid(), tom: z.uuid().nullable() }).strict()).max(500),
  })
  .strict();
export type CorpoMapeamento = z.infer<typeof CorpoMapeamento>;

/** `PUT /v1/painel/admin/linhas/{id}?loja=`: liga ou desliga a Linha (Botão nos produtos dela). */
export const CorpoLinha = z.object({ ativa: z.boolean() }).strict();
export type CorpoLinha = z.infer<typeof CorpoLinha>;
