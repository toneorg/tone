// Devoluções por tom (RF-701, RF-702, issue #26).
//
//   POST /v1/devolucoes       uma Devolução em JSON (`CorpoDevolucao`) → 201 nova | 200 atualizada;
//                             grava com origem `api`
//   POST /v1/devolucoes/csv   CSV (corpo `text/csv` ou campo `arquivo` de multipart) → 200 com o
//                             relatório por linha (`RespostaImportacao`)
//
// Autenticação por `Authorization: Bearer …`:
//   - `tone_sk_…`: token de API da Loja (sistema da Loja); a Loja é a do token.
//   - outro: access token do Supabase Auth (painel). A Loja vem de `?loja={slug}`, que pode faltar
//     quando o Lojista só tem uma. Lojista só na própria Loja; Admin tone em qualquer uma.
// Sem credencial válida: 401. Credencial válida sem acesso à Loja pedida: 403.
import { CorpoDevolucao, SlugLoja } from "@tone/contracts";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { importarCsv } from "../devolucoes/importacao.ts";
import type { RepositorioDevolucoes } from "../devolucoes/repositorio.ts";
import { responderErro } from "../erros.ts";
import type { RepositorioAcesso } from "../lojas/acesso.ts";
import type { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { VerificadorDeSessao } from "../seguranca/sessao.ts";
import { ehTokenDeApi, hashDoToken } from "../seguranca/token-api.ts";
import type { AmbienteApi } from "../tipos.ts";

export type DepsDevolucoes = {
  devolucoes: {
    repositorio: RepositorioDevolucoes;
    acesso: RepositorioAcesso;
    /** Sessão do Supabase; sem ela, só o token de API entra. */
    sessao?: VerificadorDeSessao;
    /** Por IP, antes de ir ao banco. */
    limite: LimiteDeRequisicoes;
  };
};

function autenticar(deps: DepsDevolucoes["devolucoes"]): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    const ip = c.req.header("fly-client-ip") ?? "sem-ip";
    if (!deps.limite.contar(ip)) {
      c.header("Retry-After", String(deps.limite.segundosAteLiberar(ip)));
      return responderErro(c, "limite_de_requisicoes", 429);
    }
    const credencial = /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "")?.[1];
    if (!credencial) return responderErro(c, "nao_autorizado", 401);

    if (ehTokenDeApi(credencial)) {
      const loja = await deps.acesso.lojaDoToken(hashDoToken(credencial));
      if (!loja) return responderErro(c, "nao_autorizado", 401);
      c.set("lojaAutorizada", loja);
      return next();
    }

    const usuario = deps.sessao ? await deps.sessao(credencial) : null;
    if (!usuario) return responderErro(c, "nao_autorizado", 401);
    const slug = c.req.query("loja");
    if (slug !== undefined && !SlugLoja.safeParse(slug).success) return responderErro(c, "requisicao_invalida", 400);
    const acesso = await deps.acesso.lojaDoUsuario(usuario, slug);
    if (acesso === "ambigua") return responderErro(c, "requisicao_invalida", 400);
    if (acesso === "sem_acesso") return responderErro(c, "proibido", 403);
    c.set("lojaAutorizada", acesso);
    return next();
  };
}

async function textoDoCsv(c: Context<AmbienteApi>): Promise<string | null> {
  const tipo = c.req.header("content-type") ?? "";
  if (tipo.startsWith("multipart/form-data")) {
    const arquivo = (await c.req.parseBody()).arquivo;
    return arquivo instanceof File ? arquivo.text() : null;
  }
  return c.req.text();
}

/** A Loja que `autenticar` pôs; as rotas só rodam depois dele. */
function lojaDa(c: Context<AmbienteApi>): string {
  const loja = c.get("lojaAutorizada");
  if (!loja) throw new Error("rota_sem_autenticacao");
  return loja.id;
}

export function rotasDevolucoes({ devolucoes: deps }: DepsDevolucoes) {
  const app = new Hono<AmbienteApi>();
  app.use("*", autenticar(deps));

  app.post("/", async (c) => {
    const corpo = CorpoDevolucao.safeParse(await c.req.json().catch(() => null));
    if (!corpo.success) return responderErro(c, "requisicao_invalida", 400);
    const [r] = await deps.repositorio.registrar(lojaDa(c), [corpo.data], "api");
    if (!r) throw new Error("devolucao_sem_resultado");
    if (!r.ok) return responderErro(c, r.erro, 422);
    return c.json({ id: r.id, nova: r.nova, evidencia: r.evidencia }, r.nova ? 201 : 200);
  });

  app.post("/csv", async (c) => {
    const texto = await textoDoCsv(c);
    if (texto === null) return responderErro(c, "csv_invalido", 400);
    const relatorio = await importarCsv(deps.repositorio, lojaDa(c), texto);
    if (!relatorio) return responderErro(c, "csv_invalido", 400);
    return c.json(relatorio, 200);
  });

  return app;
}
