// Contratos compartilhados entre loader, Widget, API e painel (docs/arquitetura.md).
// Vocabulário de CONTEXT.md: Subtom, Confiança. Os valores vêm do motor (@tone/engine), que os usa
// no cálculo; aqui fica só a validação de entrada, para os dois lados nunca divergirem.
import { CONFIANCAS, GRUPOS, SUBTONS } from "@tone/engine";
import { z } from "zod";

export const Subtom = z.enum(SUBTONS);
export type Subtom = z.infer<typeof Subtom>;

export const Confianca = z.enum(CONFIANCAS);
export type Confianca = z.infer<typeof Confianca>;

/** Grupo do Visitante no sorteio do Grupo de controle (ADR 0006). */
export const Grupo = z.enum(GRUPOS);
export type Grupo = z.infer<typeof Grupo>;

export * from "./acerto.ts";
export * from "./admin.ts";
export * from "./aparencia.ts";
export * from "./api.ts";
export * from "./curadoria.ts";
export * from "./devolucoes.ts";
export type * from "./loader.ts";
export * from "./mensagens.ts";
export * from "./painel.ts";
export * from "./painel-tons.ts";
export * from "./resultados.ts";
export * from "./runtime.ts";
export * from "./tema.ts";
