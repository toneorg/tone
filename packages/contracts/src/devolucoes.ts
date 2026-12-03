// Contratos das Devoluções por tom (RF-701, RF-702, issue #26): `POST /v1/devolucoes` (uma, em JSON)
// e `POST /v1/devolucoes/csv` (várias, com relatório por linha). Vale para o painel (sessão Supabase
// do Lojista ou do Admin tone) e para o sistema da Loja (token de API).
import { z } from "zod";

/** Motivo de tom da Devolução (coluna `devolucoes.motivo`). */
export const MOTIVOS_DE_DEVOLUCAO = ["mais_claro", "mais_escuro", "subtom", "outro"] as const;
export const MotivoDevolucao = z.enum(MOTIVOS_DE_DEVOLUCAO);
export type MotivoDevolucao = z.infer<typeof MotivoDevolucao>;

/** Motivos que dizem que o Tom errou: contam contra no Acerto de tom e viram evidência. `outro` não. */
export const MOTIVOS_DE_TOM: readonly MotivoDevolucao[] = ["mais_claro", "mais_escuro", "subtom"];

const Texto = z.string().trim().min(1).max(64);

/** Data do calendário `AAAA-MM-DD` que existe (rejeita 2026-02-30). */
export const DataDevolucao = z.iso.date();

/**
 * Uma Devolução por tom. `pedido` é o id do pedido na plataforma (na Shopify, o número longo da URL
 * do pedido no admin, o mesmo de `pedidos.externo_id`). O item sai de `variante` (id da variante na
 * plataforma) ou, sem ela, de `sku`.
 */
export const CorpoDevolucao = z
  .object({
    pedido: Texto,
    variante: Texto.optional(),
    sku: Texto.optional(),
    motivo: MotivoDevolucao,
    data: DataDevolucao,
  })
  .strict()
  .refine((d) => d.variante || d.sku, { message: "variante ou sku", path: ["variante"] });
export type CorpoDevolucao = z.infer<typeof CorpoDevolucao>;

/** Por que uma Devolução (ou linha do CSV) não entrou. */
export const ErroDeDevolucao = z.enum([
  /** Pedido que a tone não recebeu nesta Loja (ou já apagado a pedido da Cliente). */
  "pedido_nao_encontrado",
  /** O pedido existe, mas nenhum item tem essa variante ou SKU. */
  "item_nao_encontrado",
  /** Coluna vazia ou fora do formato (o campo vai em `campo`). */
  "campo_invalido",
  /** O mesmo item aparece de novo mais abaixo no CSV; vale a última linha. */
  "item_repetido",
]);
export type ErroDeDevolucao = z.infer<typeof ErroDeDevolucao>;

/** `POST /v1/devolucoes` → 201 (nova) ou 200 (o item já tinha Devolução e foi atualizada). */
export const RespostaDevolucao = z.object({
  id: z.uuid(),
  nova: z.boolean(),
  /** Gravou evidência Âncora→Tom (item atribuído a uma Recomendação por Âncora, motivo de tom). */
  evidencia: z.boolean(),
});
export type RespostaDevolucao = z.infer<typeof RespostaDevolucao>;

/** Colunas do CSV, na primeira linha, em qualquer ordem. `variante` ou `sku` pode faltar. */
export const COLUNAS_DO_CSV = ["pedido", "variante", "sku", "motivo", "data"] as const;
export const ColunaCsv = z.enum(COLUNAS_DO_CSV);
export type ColunaCsv = z.infer<typeof ColunaCsv>;

export const ErroDaLinha = z.object({
  /** Linha do arquivo, contando o cabeçalho como 1. */
  linha: z.number().int().min(2),
  erro: ErroDeDevolucao,
  campo: ColunaCsv.optional(),
});
export type ErroDaLinha = z.infer<typeof ErroDaLinha>;

/** `POST /v1/devolucoes/csv` → 200 com o relatório; as linhas válidas entram mesmo com erro em outras. */
export const RespostaImportacao = z.object({
  linhas: z.number().int().min(0),
  novas: z.number().int().min(0),
  atualizadas: z.number().int().min(0),
  com_evidencia: z.number().int().min(0),
  erros: z.array(ErroDaLinha),
});
export type RespostaImportacao = z.infer<typeof RespostaImportacao>;

/** Mais linhas que isso num arquivo: 400 `csv_invalido` (o corpo também tem limite de 256 KB). */
export const MAX_LINHAS_CSV = 5_000;
