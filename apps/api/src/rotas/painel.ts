// Rotas do painel (RF-801, issue #27). Só a sessão do Supabase Auth entra (Lojista ou Admin tone);
// o token de API da Loja não serve aqui.
//
//   GET    /v1/painel/lojas                      → 200 `RespostaLojasDoPainel`
//   GET    /v1/painel/loja?loja=                 → 200 `RespostaLojaDoPainel`
//   GET    /v1/painel/equipe?loja=               → 200 `RespostaEquipe`
//   POST   /v1/painel/equipe?loja=   {email}     → 201 `RespostaConvite` | 409 ja_na_equipe
//                                                  | 503 convite_indisponivel (sem a chave ou Auth fora)
//   DELETE /v1/painel/equipe/{id}?loja=          → 204 | 404 | 409 nao_pode_remover_a_si
//   GET    /v1/painel/resultados?loja=&de=&ate=  → 200 `RespostaResultados` (#28) | 400 período inválido
//   GET    /v1/painel/tons?loja=                 → 200 `RespostaTonsDoPainel` (#29)
//   GET    /v1/painel/ancoras?loja=              → 200 `RespostaAncorasDoPainel` (#29)
//   GET    /v1/painel/aparencia?loja=            → 200 `RespostaAparencia` (#30)
//   PUT    /v1/painel/aparencia?loja=  {…}       → 200 `RespostaAparencia` | 400 fora do contrato
//   GET    /v1/painel/instalacao?loja=           → 200 `RespostaInstalacao` (#30)
//   GET    /v1/painel/uso?loja=                  → 200 `RespostaUso` (#30)
//   *      /v1/painel/admin/*                    → ferramenta do Admin tone (#31, `rotas/admin.ts`)
//
// A Loja vem de `?loja={slug}`, que pode faltar quando o Lojista só tem uma (`exigirLojaDaSessao`,
// a mesma regra do RLS). Sem sessão válida: 401; sessão sem acesso à Loja: 403.
// Rotas novas de uma Loja (#28, #29, #30): o caminho entra em `ROTAS_DA_LOJA` e a rota lê `lojaDa(c)`.
import {
  CorpoAparencia,
  CorpoConvite,
  PeriodoResultados,
  type RespostaAparencia,
  type RespostaConvite,
  type RespostaEquipe,
  type RespostaInstalacao,
  type RespostaLojaDoPainel,
  type RespostaLojasDoPainel,
  type RespostaResultados,
  type RespostaUso,
  resolverPeriodo,
} from "@tone/contracts";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { responderErro } from "../erros.ts";
import type { Log } from "../log.ts";
import type { RepositorioAcesso } from "../lojas/acesso.ts";
import type { RepositorioAparencia } from "../lojas/aparencia.ts";
import { type AuthAdmin, ErroAuthAdmin } from "../lojas/auth-admin.ts";
import type { Membro, RepositorioEquipe } from "../lojas/equipe.ts";
import type { RepositorioInstalacao } from "../lojas/instalacao.ts";
import type { RepositorioTonsEAncoras } from "../lojas/tons-e-ancoras.ts";
import type { RepositorioUso } from "../lojas/uso.ts";
import { intervaloDoPeriodo, montarResultados } from "../resultados/calculo.ts";
import type { RepositorioResultados } from "../resultados/repositorio.ts";
import { credencialBearer, passarNoLimite } from "../seguranca/credencial.ts";
import type { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { VerificadorDeSessao } from "../seguranca/sessao.ts";
import type { AmbienteApi } from "../tipos.ts";
import { type DepsAdmin, rotasAdmin } from "./admin.ts";
import { exigirLojaDaSessao, lojaDa, usuarioDa } from "./sessao-loja.ts";

export type DepsPainel = {
  painel: {
    sessao: VerificadorDeSessao;
    acesso: RepositorioAcesso;
    equipe: RepositorioEquipe;
    resultados: RepositorioResultados;
    tonsEAncoras: RepositorioTonsEAncoras;
    /** Aparência e instalação (#30). */
    aparencia: RepositorioAparencia;
    instalacao: RepositorioInstalacao;
    uso: RepositorioUso;
    /** Origem pública da API, para a URL do loader; sem ela, a da requisição. */
    urlApi?: string;
    /**
     * Chamado depois de salvar a Aparência, com o slug: esquece a Loja no cache da API, para o
     * `/l/{loja}.js` novo sair já na próxima requisição (só o `max-age` de 5 min fica no caminho).
     */
    aoSalvarAparencia?: (slug: string) => void;
    /** Contas e e-mails do Supabase Auth; sem ele, convidar quem não tem conta responde 503. */
    auth?: AuthAdmin;
    /**
     * Por usuário, depois de conferir a sessão: o painel chama a API do servidor da Vercel, então
     * o IP de origem é o mesmo para todo mundo.
     */
    limite: LimiteDeRequisicoes;
    /** Convites, por usuário: cada um pode criar conta e mandar e-mail, então bem mais apertado. */
    limiteConvite: LimiteDeRequisicoes;
    /** Ferramenta do Admin tone (#31, `rotas/admin.ts`); sem ela, `/v1/painel/admin/*` responde 404. */
    admin?: DepsAdmin;
    log: Log;
  };
};

/** Caminhos que agem sobre uma Loja (`?loja=`). */
// `/x/*` cobre também `/x`.
const ROTAS_DA_LOJA = ["/loja", "/equipe/*", "/resultados", "/tons", "/ancoras", "/aparencia", "/instalacao", "/uso"];

const IdConta = z.uuid();

function sessao(deps: DepsPainel["painel"]): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    const credencial = credencialBearer(c);
    const usuario = credencial ? await deps.sessao(credencial) : null;
    if (!usuario) return responderErro(c, "nao_autorizado", 401);
    const estourou = passarNoLimite(c, deps.limite, usuario);
    if (estourou) return estourou;
    c.set("usuario", usuario);
    return next();
  };
}

/** Leitura do painel: nunca guardada em cache no caminho. */
function semCache(c: Context<AmbienteApi>) {
  c.header("Cache-Control", "private, no-store");
}

export function rotasPainel({ painel: deps }: DepsPainel) {
  const app = new Hono<AmbienteApi>();
  const comVoce = (c: Context<AmbienteApi>, m: Membro) => ({ ...m, voce: m.id === usuarioDa(c) });

  /**
   * Põe a conta do e-mail na equipe. Sem conta, o Auth cria e manda o convite; com conta, manda o
   * link de entrada como aviso. Responde igual nos dois casos, para não revelar quem tem conta.
   */
  async function convidarParaEquipe(loja: string, email: string): Promise<string | "ja_na_equipe" | "sem_auth"> {
    let conta = await deps.equipe.contaPorEmail(email);
    const nova = !conta;
    if (!conta) {
      if (!deps.auth) return "sem_auth";
      conta = (await deps.auth.convidar(email)) ?? (await deps.equipe.contaPorEmail(email));
      if (!conta) throw new Error("convite_sem_conta");
    }
    if (!(await deps.equipe.adicionar(loja, conta))) return "ja_na_equipe";
    if (!nova && deps.auth) {
      // O aviso é cortesia: falhar não desfaz a entrada na equipe.
      await deps.auth
        .avisar(email)
        .catch((e: unknown) =>
          deps.log.erro("painel_aviso_equipe_falhou", { loja, erro: e instanceof Error ? e.message : String(e) }),
        );
    }
    return conta;
  }

  app.use("*", sessao(deps));
  for (const caminho of ROTAS_DA_LOJA) app.use(caminho, exigirLojaDaSessao(deps.acesso));
  if (deps.admin) app.route("/admin", rotasAdmin(deps.admin, deps.acesso, deps.log));

  app.get("/lojas", async (c) => {
    const corpo: RespostaLojasDoPainel = await deps.acesso.lojasDoPainel(usuarioDa(c));
    semCache(c);
    return c.json(corpo);
  });

  app.get("/loja", async (c) => {
    const corpo: RespostaLojaDoPainel = await deps.acesso.lojaDoPainel(usuarioDa(c), lojaDa(c).id);
    semCache(c);
    return c.json(corpo);
  });

  app.get("/tons", async (c) => {
    const corpo = await deps.tonsEAncoras.tons(lojaDa(c).id);
    semCache(c);
    return c.json(corpo);
  });

  app.get("/ancoras", async (c) => {
    const corpo = await deps.tonsEAncoras.ancoras(lojaDa(c).id);
    semCache(c);
    return c.json(corpo);
  });

  app.get("/equipe", async (c) => {
    const membros = await deps.equipe.membros(lojaDa(c).id);
    const corpo: RespostaEquipe = { membros: membros.map((m) => comVoce(c, m)) };
    semCache(c);
    return c.json(corpo);
  });

  app.post("/equipe", async (c) => {
    const loja = lojaDa(c).id;
    const estourou = passarNoLimite(c, deps.limiteConvite, usuarioDa(c));
    if (estourou) return estourou;
    const corpo = CorpoConvite.safeParse(await c.req.json().catch(() => null));
    if (!corpo.success) return responderErro(c, "requisicao_invalida", 400);

    let conta: Awaited<ReturnType<typeof convidarParaEquipe>>;
    try {
      conta = await convidarParaEquipe(loja, corpo.data.email);
    } catch (e) {
      if (!(e instanceof ErroAuthAdmin)) throw e;
      deps.log.erro("painel_convite_falhou", { loja, erro: e.message });
      return responderErro(c, "convite_indisponivel", 503);
    }
    if (conta === "sem_auth") return responderErro(c, "convite_indisponivel", 503);
    if (conta === "ja_na_equipe") return responderErro(c, "ja_na_equipe", 409);
    deps.log.info("painel_convite", { loja, por: usuarioDa(c), conta });

    const membro = await deps.equipe.membro(loja, conta);
    if (!membro) throw new Error("membro_sumiu");
    const resposta: RespostaConvite = { membro: comVoce(c, membro) };
    return c.json(resposta, 201);
  });

  app.delete("/equipe/:conta", async (c) => {
    const conta = IdConta.safeParse(c.req.param("conta"));
    if (!conta.success) return responderErro(c, "nao_encontrado", 404);
    if (conta.data === usuarioDa(c)) return responderErro(c, "nao_pode_remover_a_si", 409);
    if (!(await deps.equipe.remover(lojaDa(c).id, conta.data))) return responderErro(c, "nao_encontrado", 404);
    deps.log.info("painel_remocao", { loja: lojaDa(c).id, por: usuarioDa(c), conta: conta.data });
    return c.body(null, 204);
  });

  app.get("/resultados", async (c) => {
    const pedido = PeriodoResultados.safeParse({ de: c.req.query("de"), ate: c.req.query("ate") });
    const periodo = pedido.success ? resolverPeriodo(pedido.data) : null;
    if (!periodo) return responderErro(c, "requisicao_invalida", 400);
    const contagens = await deps.resultados.contar(lojaDa(c).id, intervaloDoPeriodo(periodo));
    const corpo: RespostaResultados = montarResultados(periodo, contagens);
    semCache(c);
    return c.json(corpo);
  });

  app.get("/aparencia", async (c) => {
    const corpo: RespostaAparencia = { aparencia: await deps.aparencia.ler(lojaDa(c).id) };
    semCache(c);
    return c.json(corpo);
  });

  app.put("/aparencia", async (c) => {
    const loja = lojaDa(c);
    const pedido = CorpoAparencia.safeParse(await c.req.json().catch(() => null));
    if (!pedido.success) return responderErro(c, "requisicao_invalida", 400);
    const corpo: RespostaAparencia = { aparencia: await deps.aparencia.salvar(loja.id, pedido.data) };
    deps.aoSalvarAparencia?.(loja.slug);
    deps.log.info("painel_aparencia", { loja: loja.id, por: usuarioDa(c) });
    semCache(c);
    return c.json(corpo);
  });

  app.get("/instalacao", async (c) => {
    const loja = lojaDa(c);
    const base = (deps.urlApi ?? new URL(c.req.url).origin).replace(/\/+$/, "");
    const corpo: RespostaInstalacao = {
      ...(await deps.instalacao.instalacao(loja.id)),
      url_loader: `${base}/l/${loja.slug}.js`,
    };
    semCache(c);
    return c.json(corpo);
  });

  app.get("/uso", async (c) => {
    const corpo: RespostaUso = await deps.uso.uso(lojaDa(c).id);
    semCache(c);
    return c.json(corpo);
  });

  return app;
}
