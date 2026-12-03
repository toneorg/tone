// Curadoria de cor e Biblioteca de âncoras (RF-903, RF-904, issue #32), montadas em
// `/v1/painel/admin/curadoria` dentro da ferramenta do Admin tone (`rotas/admin.ts`, que confere
// `admins_tone`; Lojista recebe 403). Contratos em `packages/contracts/src/curadoria.ts`.
//
//   GET /biblioteca                          → 200 `RespostaLinhasDaCuradoria`
//   GET /linhas?loja=                        → 200 `RespostaLinhasDaCuradoria`
//   GET /linhas/{id}                         → 200 `RespostaLinhaDaCuradoria` | 404
//   PUT /tons/{id}     CorpoTomDaCuradoria   → 200 `RespostaLinhaDaCuradoria` | 404 | 400 | 409
//                                              linha_sem_cor (tirar a última cor de Linha ligada)
//   PUT /linhas/{id}   CorpoLinhaDaCuradoria → 200 `RespostaLinhaDaCuradoria` | 404 (não existe ou
//                                              é de uma Loja) | 409 linha_sem_cor
//
// A Cor de referência tirada do swatch é calculada no painel (servidor da Vercel, com o sharp de
// `@tone/catalog`), que manda aqui o hex, a origem e a confiança: a API não decodifica imagem.
import { CorpoLinhaDaCuradoria, CorpoTomDaCuradoria, type RespostaLinhaDaCuradoria } from "@tone/contracts";
import { type Context, Hono } from "hono";
import { z } from "zod";
import type { RepositorioCuradoria } from "../admin/curadoria.ts";
import { responderErro } from "../erros.ts";
import type { Log } from "../log.ts";
import type { RepositorioAcesso } from "../lojas/acesso.ts";
import type { AmbienteApi } from "../tipos.ts";
import { exigirLojaDaSessao, lojaDa, usuarioDa } from "./sessao-loja.ts";

const Id = z.uuid();

/** Corpo JSON conferido pelo esquema, ou `null` (a rota responde 400). */
async function corpo<T>(c: Context<AmbienteApi>, esquema: z.ZodType<T>): Promise<T | null> {
  const r = esquema.safeParse(await c.req.json().catch(() => null));
  return r.success ? r.data : null;
}

export function rotasCuradoria(repo: RepositorioCuradoria, acesso: RepositorioAcesso, log: Log) {
  const app = new Hono<AmbienteApi>();

  async function responderLinha(c: Context<AmbienteApi>, id: string) {
    const linha: RespostaLinhaDaCuradoria | null = await repo.linha(id);
    if (!linha) return responderErro(c, "nao_encontrado", 404);
    return c.json(linha);
  }

  app.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "private, no-store");
  });

  app.get("/biblioteca", async (c) => c.json(await repo.linhas(null)));

  app.get("/linhas", exigirLojaDaSessao(acesso), async (c) => c.json(await repo.linhas(lojaDa(c).id)));

  app.get("/linhas/:id", async (c) => {
    const id = Id.safeParse(c.req.param("id"));
    if (!id.success) return responderErro(c, "nao_encontrado", 404);
    return responderLinha(c, id.data);
  });

  app.put("/tons/:id", async (c) => {
    const id = Id.safeParse(c.req.param("id"));
    if (!id.success) return responderErro(c, "nao_encontrado", 404);
    const pedido = await corpo(c, CorpoTomDaCuradoria);
    if (!pedido) return responderErro(c, "requisicao_invalida", 400);
    const linha = await repo.salvarTom(id.data, pedido);
    if (!linha) return responderErro(c, "nao_encontrado", 404);
    if (linha === "sem_cor") return responderErro(c, "linha_sem_cor", 409);
    log.info("admin_curadoria_tom", { por: usuarioDa(c), linha, tom: id.data, origem: pedido.cor?.origem ?? null });
    return responderLinha(c, linha);
  });

  app.put("/linhas/:id", async (c) => {
    const id = Id.safeParse(c.req.param("id"));
    if (!id.success) return responderErro(c, "nao_encontrado", 404);
    const pedido = await corpo(c, CorpoLinhaDaCuradoria);
    if (!pedido) return responderErro(c, "requisicao_invalida", 400);
    const desfecho = await repo.ativarDaBiblioteca(id.data, pedido.ativa);
    if (desfecho === null) return responderErro(c, "nao_encontrado", 404);
    if (desfecho === "sem_cor") return responderErro(c, "linha_sem_cor", 409);
    log.info("admin_curadoria_linha", { por: usuarioDa(c), linha: id.data, ativa: pedido.ativa });
    return responderLinha(c, id.data);
  });

  return app;
}
