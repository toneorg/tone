// Contratos de Aparência e instalação do painel (RF-804, G6, issue #30). Sessão do Supabase Auth
// (Lojista ou Admin tone); a Loja vem de `?loja={slug}`.
//
//   GET|PUT /v1/painel/aparencia   cores, fonte (da página ou do Google Fonts), raio, textos e posição do Botão
//   GET     /v1/painel/instalacao  plataforma, app Shopify, último sinal do loader, PDPs com Botão
//   GET     /v1/painel/uso         Recomendações cobradas no mês e a Faixa
import { z } from "zod";
import { buscarFonteGoogle } from "./catalogo-de-fontes.ts";
import type { PlataformaDaLoja } from "./loader.ts";
import { StatusLoja } from "./painel.ts";
import {
  CHAVES_DE_TEXTO,
  type ChaveDeTexto,
  CONTRASTE_MINIMO,
  contraste,
  FONTE_CSS,
  MAX_TEXTO,
  POSICOES_DO_BOTAO,
  RAIO_MAX_PX,
} from "./tema.ts";

/** Onde o Botão entra quando o tema não reservou espaço: antes ou depois do botão de compra. */
export const PosicaoDoBotao = z.enum(POSICOES_DO_BOTAO);
export type PosicaoDoBotao = z.infer<typeof PosicaoDoBotao>;

/** `#rrggbb` (o que o seletor de cor do navegador manda), guardado em minúsculas. */
const Cor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((c) => c.toLowerCase());

/**
 * Família de fonte em CSS, que a página da Loja já carrega. Só o que o loader e o Widget aceitam:
 * letras sem acento, números, espaço, vírgula, hífen e aspas. Vazio = a fonte da página.
 */
const Fonte = z
  .string()
  .trim()
  .refine((f) => f === "" || FONTE_CSS.test(f))
  .nullable()
  .transform((f) => f || null);

/**
 * Família do Google Fonts, pelo nome exato do catálogo (`@tone/contracts/fontes-google`). Vazio =
 * nenhuma: vale `fonte` (ou a fonte da página).
 */
const FonteGoogle = z
  .string()
  .trim()
  .refine((f) => f === "" || buscarFonteGoogle(f) !== null, { message: "fonte_google_desconhecida" })
  .nullable()
  .transform((f) => f || null);

/** Texto vazio volta ao padrão: a chave sai do objeto. */
const textos = Object.fromEntries(
  CHAVES_DE_TEXTO.map((k) => [k, z.string().trim().max(MAX_TEXTO[k]).optional()]),
) as Record<ChaveDeTexto, z.ZodOptional<z.ZodString>>;
const Textos = z
  .object(textos)
  .strict()
  .transform(
    (t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v)) as Partial<Record<ChaveDeTexto, string>>,
  );

const campos = {
  cor_primaria: Cor,
  cor_texto_primaria: Cor,
  fonte: Fonte,
  fonte_google: FonteGoogle,
  raio_px: z.number().int().min(0).max(RAIO_MAX_PX),
  textos: Textos,
  posicao: PosicaoDoBotao,
  /**
   * Mostrar, na busca da Âncora, a foto das bases de outras marcas (G37). Desligado por padrão: a
   * Loja escolhe se quer embalagem de outra marca na página de produto dela.
   */
  fotos_das_ancoras: z.boolean(),
};

/** A Aparência como a API devolve (o que está salvo, já normalizado). */
export const AparenciaDaLoja = z.object(campos);
export type AparenciaDaLoja = z.infer<typeof AparenciaDaLoja>;

/**
 * `PUT /v1/painel/aparencia`: a Aparência inteira. O texto do Botão precisa de contraste AA sobre a
 * cor primária (RNF-12): o Botão fica na página da Loja e não troca a cor sozinho.
 */
export const CorpoAparencia = z
  // `fonte_google` ou `fotos_das_ancoras` ausente (painel de antes do campo) mantém o que está salvo.
  .object({ ...campos, fonte_google: FonteGoogle.optional(), fotos_das_ancoras: z.boolean().optional() })
  .strict()
  .refine((a) => contraste(a.cor_primaria, a.cor_texto_primaria) >= CONTRASTE_MINIMO, {
    message: "contraste_insuficiente",
    path: ["cor_texto_primaria"],
  });
export type CorpoAparencia = z.input<typeof CorpoAparencia>;

/** `GET|PUT /v1/painel/aparencia` → 200. */
export const RespostaAparencia = z.object({ aparencia: AparenciaDaLoja });
export type RespostaAparencia = z.infer<typeof RespostaAparencia>;

const Momento = z.iso.datetime();

/** Uma Linha da Loja com produto mapeado: onde o Botão pode aparecer. */
export const LinhaInstalada = z.object({
  id: z.uuid(),
  nome: z.string(),
  /** Produtos (PDPs) da Loja mapeados para esta Linha. */
  produtos: z.number().int().nonnegative(),
  /** Último sinal do loader numa PDP desta Linha nos últimos 30 dias; nulo sem sinal. */
  ultimo_sinal: Momento.nullable(),
});
export type LinhaInstalada = z.infer<typeof LinhaInstalada>;

/** Dias olhados para trás no sinal por Linha. */
export const DIAS_SINAL_POR_LINHA = 30;

/** `GET /v1/painel/instalacao` → 200. Sem contagem de Visitantes: só datas e produtos (RF-805). */
export const RespostaInstalacao = z.object({
  status: StatusLoja,
  plataforma: z.enum(["shopify", "vtex", "woocommerce", "outra"] satisfies PlataformaDaLoja[]),
  /** URL do script da Loja (`<script async src>`), para instalar fora da Shopify. */
  url_loader: z.url(),
  /** App Shopify; nulo se a Loja nunca o instalou. */
  shopify: z
    .object({
      shop: z.string(),
      instalado_em: Momento,
      desinstalado_em: Momento.nullable(),
      /** A Shopify recusou renovar o acesso: o Lojista precisa abrir o app de novo. */
      reautorizar: z.boolean(),
    })
    .nullable(),
  /**
   * Último carregamento do loader numa PDP de base com Linha mapeada (o `botao_elegivel` que os dois
   * grupos registram). Nulo: ainda nenhum.
   */
  ultimo_carregamento: Momento.nullable(),
  produtos: z.object({
    /** PDPs com Botão: produtos com Linha mapeada. */
    com_botao: z.number().int().nonnegative(),
    /** Produtos importados ainda sem Linha (sem Botão). */
    sem_linha: z.number().int().nonnegative(),
  }),
  linhas: z.array(LinhaInstalada),
});
export type RespostaInstalacao = z.infer<typeof RespostaInstalacao>;

/** Meses de histórico em `GET /v1/painel/uso`, contando o atual. */
export const MESES_DE_USO = 6;

const UsoDoMes = z.object({
  /** `AAAA-MM`, no fuso de São Paulo. */
  mes: z.string().regex(/^\d{4}-\d{2}$/),
  recomendacoes_cobradas: z.number().int().nonnegative(),
});

/** `GET /v1/painel/uso` → 200: o consumo da Faixa (Recomendações cobradas, RF-307). */
export const RespostaUso = z.object({
  /** Faixa contratada (`piloto` no Piloto). */
  faixa: z.string(),
  /** Teto de Recomendações cobradas no mês; nulo = sem teto (Piloto). */
  teto: z.number().int().positive().nullable(),
  /** Do mês atual para trás, `MESES_DE_USO` meses, com zero nos meses sem uso. */
  meses: z.array(UsoDoMes).min(1),
});
export type RespostaUso = z.infer<typeof RespostaUso>;
