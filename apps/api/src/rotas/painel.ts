// Rotas do painel (RF-801, issue #27). Só a sessão do Supabase Auth entra (Lojista ou Admin tone);
// o token de API da Loja não serve aqui.
//
//   GET    /v1/painel/lojas                      → 200 `RespostaLojasDoPainel`
//   GET    /v1/painel/equipe?loja=               → 200 `RespostaEquipe`
//   POST   /v1/painel/equipe?loja=   {email}     → 201 `RespostaConvite` | 409 ja_na_equipe
//                                                  | 503 convite_indisponivel (sem a chave do Auth)
//   DELETE /v1/painel/equipe/{id}?loja=          → 204 | 404 | 409 nao_pode_remover_a_si
//
// A Loja vem de `?loja={slug}`, que pode faltar quando o Lojista só tem uma (regra de
// `lojas/acesso.ts`, a mesma do RLS). Sem sessão válida: 401; sessão sem acesso à Loja: 403.
// As rotas novas do painel (#28, #29, #30) entram aqui, depois de `sessao` e com `lojaDaSessao`.
import { CorpoConvite, type RespostaConvite, type RespostaEquipe, type RespostaLojasDoPainel } from "@tone/contracts";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { responderErro } from "../erros.ts";
import type { RepositorioAcesso } from "../lojas/acesso.ts";
import type { ConvidarNoAuth } from "../lojas/auth-admin.ts";
import type { RepositorioEquipe } from "../lojas/equipe.ts";
import type { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { VerificadorDeSessao } from "../seguranca/sessao.ts";
import type { AmbienteApi } from "../tipos.ts";
import { lojaDaSessao } from "./sessao-loja.ts";

export type DepsPainel = {
  painel: {
    sessao: VerificadorDeSessao;
    acesso: RepositorioAcesso;
    equipe: RepositorioEquipe;
    /** Cria a conta de quem é convidado; sem ele, convidar responde 503. */
    convidar?: ConvidarNoAuth;
    /**
     * Por usuário, depois de conferir a sessão: o painel chama a API do servidor da Vercel, então
     * o IP de origem é o mesmo para todo mundo.
     */
    limite: LimiteDeRequisicoes;
  };
};

function sessao(deps: DepsPainel["painel"]): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    const credencial = /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    const usuario = credencial ? await deps.sessao(credencial) : null;
    if (!usuario) return responderErro(c, "nao_autorizado", 401);
    if (!deps.limite.contar(usuario)) {
      c.header("Retry-After", String(deps.limite.segundosAteLiberar(usuario)));
      return responderErro(c, "limite_de_requisicoes", 429);
    }
    c.set("usuario", usuario);
    return next();
  };
}

const IdConta = z.uuid();

/** O usuário que `sessao` pôs; as rotas só rodam depois dele. */
function usuarioDa(c: Context<AmbienteApi>): string {
  const usuario = c.get("usuario");
  if (!usuario) throw new Error("rota_sem_sessao");
  return usuario;
}

export function rotasPainel({ painel: deps }: DepsPainel) {
  const app = new Hono<AmbienteApi>();
  app.use("*", sessao(deps));

  /** A Loja de `?loja=` se o usuário pode abri-la; senão, a resposta de erro. */
  const loja = (c: Context<AmbienteApi>) => lojaDaSessao(c, deps.acesso, usuarioDa(c));

  app.get("/lojas", async (c) => {
    const corpo: RespostaLojasDoPainel = await deps.equipe.lojasDoPainel(usuarioDa(c));
    c.header("Cache-Control", "private, no-store");
    return c.json(corpo);
  });

  app.get("/equipe", async (c) => {
    const l = await loja(c);
    if (l instanceof Response) return l;
    const corpo: RespostaEquipe = { membros: await deps.equipe.membros(l.id, usuarioDa(c)) };
    c.header("Cache-Control", "private, no-store");
    return c.json(corpo);
  });

  app.post("/equipe", async (c) => {
    const l = await loja(c);
    if (l instanceof Response) return l;
    const corpo = CorpoConvite.safeParse(await c.req.json().catch(() => null));
    if (!corpo.success) return responderErro(c, "requisicao_invalida", 400);
    const { email } = corpo.data;

    let conta = await deps.equipe.contaPorEmail(email);
    let conviteEnviado = false;
    if (!conta) {
      if (!deps.convidar) return responderErro(c, "convite_indisponivel", 503);
      conta = await deps.convidar(email);
      conviteEnviado = conta !== null;
      conta ??= await deps.equipe.contaPorEmail(email);
      if (!conta) throw new Error("convite_sem_conta");
    }
    if (!(await deps.equipe.adicionar(l.id, conta))) return responderErro(c, "ja_na_equipe", 409);

    const membro = (await deps.equipe.membros(l.id, usuarioDa(c))).find((m) => m.id === conta);
    if (!membro) throw new Error("membro_sumiu");
    const resposta: RespostaConvite = { membro, convite_enviado: conviteEnviado };
    return c.json(resposta, 201);
  });

  app.delete("/equipe/:conta", async (c) => {
    const l = await loja(c);
    if (l instanceof Response) return l;
    const conta = IdConta.safeParse(c.req.param("conta"));
    if (!conta.success) return responderErro(c, "nao_encontrado", 404);
    if (conta.data === usuarioDa(c)) return responderErro(c, "nao_pode_remover_a_si", 409);
    if (!(await deps.equipe.remover(l.id, conta.data))) return responderErro(c, "nao_encontrado", 404);
    return c.body(null, 204);
  });

  return app;
}
