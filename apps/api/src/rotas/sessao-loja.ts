// A Loja de uma requisição com sessão do painel (Devoluções por tom, #26; rotas do painel, #27):
// `?loja={slug}` ou, sem ele, a única Loja do Lojista. Lojista só na própria; Admin tone em qualquer
// uma (`lojas/acesso.ts`, a mesma regra do RLS).
import { SlugLoja } from "@tone/contracts";
import type { Context, MiddlewareHandler } from "hono";
import { responderErro } from "../erros.ts";
import type { LojaAutorizada, RepositorioAcesso } from "../lojas/acesso.ts";
import type { AmbienteApi } from "../tipos.ts";

/** A Loja autorizada, ou a resposta de erro pronta (400 slug inválido ou ambíguo, 403 sem acesso). */
export async function lojaDaSessao(
  c: Context<AmbienteApi>,
  acesso: RepositorioAcesso,
  usuario: string,
): Promise<LojaAutorizada | Response> {
  const slug = c.req.query("loja");
  if (slug !== undefined && !SlugLoja.safeParse(slug).success) return responderErro(c, "requisicao_invalida", 400);
  const r = await acesso.lojaDoUsuario(usuario, slug);
  if (r === "ambigua") return responderErro(c, "requisicao_invalida", 400);
  if (r === "sem_acesso") return responderErro(c, "proibido", 403);
  return r;
}

/**
 * Middleware das rotas de uma Loja: depois da sessão (`usuario`), põe a Loja autorizada em
 * `lojaAutorizada` ou responde o erro. As rotas leem com `lojaDa(c)`.
 */
export function exigirLojaDaSessao(acesso: RepositorioAcesso): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    const loja = await lojaDaSessao(c, acesso, usuarioDa(c));
    if (loja instanceof Response) return loja;
    c.set("lojaAutorizada", loja);
    return next();
  };
}

/** O usuário que o middleware de sessão pôs; as rotas só rodam depois dele. */
export function usuarioDa(c: Context<AmbienteApi>): string {
  const usuario = c.get("usuario");
  if (!usuario) throw new Error("rota_sem_sessao");
  return usuario;
}

/** A Loja que o middleware pôs; as rotas só rodam depois dele. */
export function lojaDa(c: Context<AmbienteApi>): LojaAutorizada {
  const loja = c.get("lojaAutorizada");
  if (!loja) throw new Error("rota_sem_loja");
  return loja;
}
