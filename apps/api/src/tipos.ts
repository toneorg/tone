// Tipos do Hono compartilhados entre o app e as rotas.
import type { RequestIdVariables } from "hono/request-id";
import type { LojaAutorizada } from "./lojas/acesso.ts";
import type { LojaPublica } from "./lojas/repositorio.ts";

/** O que identifica uma requisição no log e no Sentry. Nunca query string, corpo ou cabeçalho. */
export type ContextoDaRequisicao = { requestId: string; metodo: string; caminho: string; rota?: string; loja?: string };

export type AmbienteApi = {
  Variables: RequestIdVariables & {
    /** Loja da requisição, posta pela guarda do runtime público. */
    loja?: LojaPublica;
    /** Loja das rotas autenticadas (token de API ou sessão do painel), posta por rotas/devolucoes.ts. */
    lojaAutorizada?: LojaAutorizada;
    /** Usuário da sessão do painel (`auth.users.id`), posto por rotas/painel.ts. */
    usuario?: string;
  };
};
