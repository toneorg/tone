// Contratos compartilhados entre loader, Widget, API e painel (docs/arquitetura.md).
// Vocabulário de CONTEXT.md: Subtom, Confiança.
import { z } from "zod";

export const Subtom = z.enum(["frio", "neutro", "quente", "oliva"]);
export type Subtom = z.infer<typeof Subtom>;

export const Confianca = z.enum(["alta", "media", "baixa"]);
export type Confianca = z.infer<typeof Confianca>;

/** Grupo do Visitante no sorteio do Grupo de controle (ADR 0006). */
export const Grupo = z.enum(["tone", "controle"]);
export type Grupo = z.infer<typeof Grupo>;

export * from "./api.ts";
