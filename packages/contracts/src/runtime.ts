// Contratos do runtime público (docs/arquitetura.md, "Rotas da API"): o que o loader e o Widget
// mandam e recebem em `/v1/lojas/{loja}/…`. A API valida a entrada com estes esquemas; a saída segue
// os mesmos tipos, para o loader (#16) e o Widget (#17) lerem sem adivinhar.
import { CONFIANCAS, GRUPOS, PERGUNTAS_DO_QUIZ, type RespostasDoQuiz as RespostasDoMotor } from "@tone/engine";
import { z } from "zod";

/** Id pseudônimo do Visitante, gerado pelo loader no domínio da Loja (mesma regra de `visitantes.id`). */
export const IdVisitante = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

/** Id da cliente logada na plataforma da Loja (ex.: `customer.id` da Shopify), quando o loader lê. */
export const IdCliente = z.string().regex(/^[A-Za-z0-9_:.-]{1,64}$/);

// ── Quiz ─────────────────────────────────────────────────────────────────────

/**
 * Respostas do Quiz: só as perguntas e os valores de `PERGUNTAS_DO_QUIZ`, nenhuma chave a mais.
 * É a barreira de minimização na entrada (RF-402); o check de `perfis.quiz` é a última.
 */
export const RespostasDoQuiz = z
  .object(
    Object.fromEntries(
      PERGUNTAS_DO_QUIZ.map((p) => [p.id, z.enum(p.opcoes.map((o) => o.valor) as [string, ...string[]]).optional()]),
    ),
  )
  .strict() as unknown as z.ZodType<RespostasDoMotor>;
export type RespostasDoQuiz = RespostasDoMotor;

// ── Catálogo como o runtime mostra ───────────────────────────────────────────

/** Um Tom para mostrar: código, nome e swatch. Nunca a cor de pele de ninguém. */
export const TomPublico = z.object({
  id: z.uuid(),
  codigo: z.string(),
  nome: z.string().nullable(),
  /** Cor de referência para pintar o swatch (pode faltar antes da Curadoria de cor). */
  hex: z.string().nullable(),
  swatch_url: z.string().nullable(),
});
export type TomPublico = z.infer<typeof TomPublico>;

export const LinhaPublica = z.object({ id: z.uuid(), nome: z.string(), marca: z.string() });
export type LinhaPublica = z.infer<typeof LinhaPublica>;

/** Variante da Loja: `id` é o id da variante na plataforma (o que vai para o carrinho). */
export const VariantePublica = z.object({ id: z.string(), sku: z.string().nullable(), em_estoque: z.boolean() });
export type VariantePublica = z.infer<typeof VariantePublica>;

// ── GET /v1/lojas/{loja}/produto?handle=|id= ─────────────────────────────────

/** O produto da PDP como o loader lê da página: `handle` ou `id` externo, um dos dois. */
const ProdutoDaPdp = z.object({
  handle: z.string().min(1).max(255).optional(),
  id: z.string().min(1).max(64).optional(),
});
const umDosDois = (q: { handle?: string; id?: string }) => Boolean(q.handle) !== Boolean(q.id);
const HANDLE_OU_ID = { message: "handle ou id, um dos dois" };

export const ConsultaProduto = ProdutoDaPdp.refine(umDosDois, HANDLE_OU_ID);

/** Produto mapeado: a Linha e os Tons dela, cada um com as Variantes deste produto (RF-103). */
export const RespostaProduto = z.object({
  linha: LinhaPublica,
  tons: z.array(TomPublico.extend({ variantes: z.array(VariantePublica) })),
});
export type RespostaProduto = z.infer<typeof RespostaProduto>;

// ── GET /v1/lojas/{loja}/ancoras?q= ──────────────────────────────────────────

export const ConsultaAncoras = z.object({ q: z.string().trim().min(2).max(60) });

/** Linhas da Biblioteca de âncoras e da própria Loja cuja marca ou nome bate com `q` (RF-202). */
export const RespostaAncoras = z.object({
  /**
   * `imagem`: a capa da embalagem (Biblioteca: coleta; Linha da Loja: importação). O Widget só mostra
   * a de outra marca quando a Loja liga `fotos_das_ancoras` (G37).
   */
  linhas: z.array(LinhaPublica.extend({ imagem: z.string().nullable().optional(), tons: z.array(TomPublico) })),
});
export type RespostaAncoras = z.infer<typeof RespostaAncoras>;

// ── POST /v1/lojas/{loja}/recomendacoes ──────────────────────────────────────

/** De onde parte a Recomendação: Âncora (Tom), Quiz, ou o Perfil já salvo (Selo inline → Widget). */
export const EntradaDaRecomendacao = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("ancora"), tom: z.uuid() }),
  z.object({ tipo: z.literal("quiz"), respostas: RespostasDoQuiz }),
  z.object({ tipo: z.literal("perfil") }),
]);
export type EntradaDaRecomendacao = z.infer<typeof EntradaDaRecomendacao>;

export const PedidoDeRecomendacao = z.object({
  visitante: IdVisitante,
  cliente: IdCliente.optional(),
  linha: z.uuid(),
  /** A Cliente aceitou a frase de consentimento (RF-201). Sem ela, nada do Perfil é guardado. */
  consentimento: z.boolean(),
  entrada: EntradaDaRecomendacao,
});
export type PedidoDeRecomendacao = z.infer<typeof PedidoDeRecomendacao>;

/** Tom recomendado com a Variante para o carrinho e o estoque (RF-305: sem estoque segue recomendado). */
export const TomRecomendado = TomPublico.extend({
  variante: z.object({ id: z.string(), sku: z.string().nullable() }).nullable(),
  em_estoque: z.boolean(),
});
export type TomRecomendado = z.infer<typeof TomRecomendado>;

export const ResultadoDaRecomendacao = z.discriminatedUnion("tipo", [
  /** Por Âncora: um Tom, a Confiança e até 2 alternativas (RF-301, RF-304). */
  z.object({
    tipo: z.literal("tom"),
    tom: TomRecomendado,
    confianca: z.enum(CONFIANCAS),
    porque: z.string(),
    alternativas: z.array(z.object({ tom: TomRecomendado, motivo: z.string() })).max(2),
  }),
  /** Pelo Quiz: os 2 Tons mais prováveis, Confiança baixa (RF-302). */
  z.object({
    tipo: z.literal("tons"),
    tons: z.tuple([TomRecomendado, TomRecomendado]),
    confianca: z.literal("baixa"),
    porque: z.string(),
  }),
  /** Sem tom (RF-303), com outra Linha da Loja que tem um Tom para ela, quando houver. */
  z.object({
    tipo: z.literal("sem_tom"),
    porque: z.string(),
    /** `imagem`: a foto principal do produto da Loja (importação de catálogo); opcional na transição. */
    outra_linha: LinhaPublica.extend({
      handle: z.string().nullable(),
      imagem: z.string().nullable().optional(),
    }).nullable(),
  }),
]);
export type ResultadoDaRecomendacao = z.infer<typeof ResultadoDaRecomendacao>;

export const RespostaRecomendacao = z.object({
  /** Id da Recomendação: vai no atributo de carrinho `_tone_rec` (RF-306). */
  id: z.uuid(),
  via: z.enum(["ancora", "quiz"]),
  resultado: ResultadoDaRecomendacao,
  /** `true` quando o Perfil foi salvo ou renovado (só com consentimento). */
  perfil_salvo: z.boolean(),
});
export type RespostaRecomendacao = z.infer<typeof RespostaRecomendacao>;

// ── GET | DELETE /v1/lojas/{loja}/perfil ─────────────────────────────────────

/**
 * Perfil do Visitante. Achar pela cliente logada (RF-401) fica para quando o id dela vier assinado
 * pela Loja (app embed da Shopify): o id cru é adivinhável e abriria o Perfil de outra pessoa.
 */
export const ConsultaPerfil = z.object({ visitante: IdVisitante, linha: z.uuid().optional() });

/** Selo inline numa Linha: o Tom (ou os 2, pelo Quiz) que o Perfil indica nela (RF-403). */
export const SeloInline = z.object({ tons: z.array(TomPublico).min(1).max(2) });
export type SeloInline = z.infer<typeof SeloInline>;

export const RespostaPerfil = z.object({
  ancora: z.object({ linha: LinhaPublica, tom: TomPublico }).nullable(),
  quiz: RespostasDoQuiz.nullable(),
  /** Com `?linha=`: o Selo inline nessa Linha; nulo em Sem tom. */
  selo: SeloInline.nullable(),
});
export type RespostaPerfil = z.infer<typeof RespostaPerfil>;

// ── GET /v1/lojas/{loja}/visitante?visitante=&handle=|id= ────────────────────

/**
 * O Visitante na PDP de um produto mapeado: o grupo guardado (a API é a fonte única, ADR 0006) e o
 * Selo inline. Na primeira vez, a API sorteia e grava o grupo; depois devolve sempre o gravado,
 * mesmo que o `controle_pct` da Loja mude. Produto sem Linha mapeada dá 404, sem gravar nada.
 */
export const ConsultaVisitante = ProdutoDaPdp.extend({ visitante: IdVisitante }).refine(umDosDois, HANDLE_OU_ID);

export const RespostaVisitante = z.object({
  grupo: z.enum(GRUPOS),
  /** Nulo no Grupo de controle, sem Perfil, ou em Sem tom: o loader não mostra Selo. */
  selo: SeloInline.nullable(),
});
export type RespostaVisitante = z.infer<typeof RespostaVisitante>;

/** "Apagar meus dados" (RF-404): o Visitante, com Perfil, Recomendações e eventos. */
export const PedidoApagarPerfil = z.object({ visitante: IdVisitante });

// ── POST /v1/lojas/{loja}/eventos ────────────────────────────────────────────

/**
 * Eventos do loader e do Widget. `botao_elegivel` vem do Grupo de controle, que não vê o Botão
 * (ADR 0006). A Recomendação e a ruptura (`ruptura`) a API registra sozinha.
 */
export const TIPOS_DE_EVENTO = ["botao_elegivel", "botao_visto", "selo_visto", "widget_aberto", "carrinho"] as const;
export const TipoDeEvento = z.enum(TIPOS_DE_EVENTO);
export type TipoDeEvento = z.infer<typeof TipoDeEvento>;

export const MAX_EVENTOS_POR_LOTE = 50;

export const LoteDeEventos = z.object({
  visitante: IdVisitante,
  eventos: z
    .array(z.object({ tipo: TipoDeEvento, linha: z.uuid().optional(), recomendacao: z.uuid().optional() }))
    .min(1)
    .max(MAX_EVENTOS_POR_LOTE),
});
export type LoteDeEventos = z.infer<typeof LoteDeEventos>;

export const RespostaEventos = z.object({ aceitos: z.number().int() });
export type RespostaEventos = z.infer<typeof RespostaEventos>;

// ── POST /v1/lojas/{loja}/pedidos (`window.tone.ordered`, RF-502) ────────────

const Preco = z.number().nonnegative().max(1e9);

export const PedidoDoScript = z.object({
  visitante: IdVisitante,
  cliente: IdCliente.optional(),
  /** Id do pedido na plataforma da Loja. Repetir o mesmo id não duplica o Pedido. */
  pedido: z.string().min(1).max(64),
  itens: z
    .array(
      z
        .object({
          /** Id da variante na plataforma; ou o SKU, quando a página de obrigado só tem ele. */
          variante: z.string().min(1).max(64).optional(),
          sku: z.string().min(1).max(64).optional(),
          qtd: z.number().int().positive().max(1000),
          preco: Preco,
        })
        .refine((i) => i.variante || i.sku, { message: "variante ou sku" }),
    )
    .min(1)
    .max(100),
  moeda: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("BRL"),
  /** Total do pedido; sem ele, a soma dos itens. */
  total: Preco.optional(),
});
export type PedidoDoScript = z.infer<typeof PedidoDoScript>;

export const RespostaPedido = z.object({
  id: z.uuid(),
  /** `false` quando o Pedido já tinha sido registrado (recarga da página de obrigado). */
  novo: z.boolean(),
  /** Itens com Variante recomendada a este Visitante: o Pedido é um Pedido atribuído. */
  atribuidos: z.number().int(),
});
export type RespostaPedido = z.infer<typeof RespostaPedido>;
