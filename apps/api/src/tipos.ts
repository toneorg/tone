// Tipos do Hono compartilhados entre o app e as rotas.
import type { RequestIdVariables } from "hono/request-id";
import type { LojaPublica } from "./lojas/repositorio.ts";

export type AmbienteApi = {
  Variables: RequestIdVariables & {
    /** Loja da requisição, posta pela guarda do runtime público. */
    loja?: LojaPublica;
  };
};
