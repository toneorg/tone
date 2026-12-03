// Rotas do runtime público (docs/arquitetura.md, issue #15), todas em `/v1/lojas/{loja}/…` atrás da
// guarda (CORS pelo domínio da Loja, limite por IP + Loja). Entrada validada pelos contratos de
// @tone/contracts; erro sempre `{ erro, request_id }`, e o loader esconde Botão e Selo (RNF-03).
import {
  AcaoNoAcerto,
  ConsultaAcertoPendente,
  ConsultaAncoras,
  ConsultaPerfil,
  ConsultaProduto,
  ConsultaVisitante,
  LoteDeEventos,
  PedidoApagarPerfil,
  PedidoDeRecomendacao,
  PedidoDoScript,
  type RespostaEventos,
  type RespostaPedido,
  type RespostaPerfil,
} from "@tone/contracts";
import { type Context, Hono } from "hono";
import type { z } from "zod";
import { responderErro } from "../erros.ts";
import type { LojaPublica } from "../lojas/repositorio.ts";
import type { DadosAcerto } from "../runtime/acerto.ts";
import type { DadosRuntime } from "../runtime/dados.ts";
import { lerPerfil, lerVisitante, recomendar } from "../runtime/recomendacao.ts";
import type { AmbienteApi } from "../tipos.ts";

type Ctx = Context<AmbienteApi>;

/** A guarda sempre põe a Loja antes destas rotas. */
function lojaDa(c: Ctx): LojaPublica {
  const loja = c.get("loja");
  if (!loja) throw new Error("rota_sem_guarda");
  return loja;
}

/** Corpo JSON validado, ou `null` (JSON quebrado ou fora do contrato). Aceita `text/plain` (sendBeacon). */
async function corpo<T>(c: Ctx, esquema: z.ZodType<T>): Promise<T | null> {
  const bruto = await c.req.json().catch(() => undefined);
  const r = esquema.safeParse(bruto);
  return r.success ? r.data : null;
}

function consulta<T>(c: Ctx, esquema: z.ZodType<T>): T | null {
  const r = esquema.safeParse(c.req.query());
  return r.success ? r.data : null;
}

const invalida = (c: Ctx) => responderErro(c, "requisicao_invalida", 400);

/**
 * "Nenhuma Pergunta de acerto" é a resposta de quase toda página da Loja: o navegador guarda por 1
 * hora, e o loader nem chega à API. A janela anda em dias; uma hora de atraso não muda nada.
 */
const CACHE_SEM_ACERTO = "private, max-age=3600";

export function rotasRuntime(deps: { dados: DadosRuntime; acertos?: DadosAcerto }) {
  const { dados, acertos } = deps;
  const app = new Hono<AmbienteApi>();

  // Respostas por Visitante não vão para cache compartilhado.
  app.use(async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });

  app.get("/produto", async (c) => {
    const q = consulta(c, ConsultaProduto);
    if (!q) return invalida(c);
    const produto = await dados.produto(lojaDa(c).id, q);
    if (!produto) return responderErro(c, "produto_nao_encontrado", 404);
    // Catálogo da Loja muda pouco: um minuto de cache no navegador poupa a API em cada PDP.
    c.header("Cache-Control", "public, max-age=60");
    return c.json(produto);
  });

  // Grupo gravado + Selo inline na PDP (#18): o loader só mostra Botão e Selo com esta resposta.
  app.get("/visitante", async (c) => {
    const q = consulta(c, ConsultaVisitante);
    if (!q) return invalida(c);
    const r = await lerVisitante(dados, lojaDa(c), q);
    if (!r) return responderErro(c, "produto_nao_encontrado", 404);
    return c.json(r);
  });

  app.get("/ancoras", async (c) => {
    const q = consulta(c, ConsultaAncoras);
    if (!q) return invalida(c);
    c.header("Cache-Control", "public, max-age=300");
    return c.json(await dados.ancoras(lojaDa(c).id, q.q));
  });

  app.post("/recomendacoes", async (c) => {
    const pedido = await corpo(c, PedidoDeRecomendacao);
    if (!pedido) return invalida(c);
    const r = await recomendar(dados, lojaDa(c), pedido);
    if ("erro" in r) return responderErro(c, r.erro, r.status);
    return c.json(r, 201);
  });

  app.get("/perfil", async (c) => {
    const q = consulta(c, ConsultaPerfil);
    if (!q) return invalida(c);
    const perfil: RespostaPerfil | null = await lerPerfil(dados, lojaDa(c).id, q);
    if (!perfil) return responderErro(c, "perfil_nao_encontrado", 404);
    return c.json(perfil);
  });

  app.delete("/perfil", async (c) => {
    // O Visitante pode vir no corpo ou na query (fetch com DELETE nem sempre leva corpo).
    const doCorpo = await c.req.json().catch(() => ({}));
    const r = PedidoApagarPerfil.safeParse({ ...c.req.query(), ...doCorpo });
    if (!r.success) return invalida(c);
    await dados.apagarPerfil(lojaDa(c).id, r.data.visitante);
    return c.body(null, 204);
  });

  app.post("/eventos", async (c) => {
    const lote = await corpo(c, LoteDeEventos);
    if (!lote) return invalida(c);
    const aceitos = await dados.registrarEventos(lojaDa(c), lote.visitante, lote.eventos);
    return c.json({ aceitos } satisfies RespostaEventos, 202);
  });

  app.post("/pedidos", async (c) => {
    const pedido = await corpo(c, PedidoDoScript);
    if (!pedido) return invalida(c);
    const r: RespostaPedido = await dados.registrarPedido(lojaDa(c), pedido);
    return c.json(r, r.novo ? 201 : 200);
  });

  // Pergunta de acerto (#24); o cartão é do loader (#25).
  if (acertos) {
    app.get("/acerto/pendente", async (c) => {
      const q = consulta(c, ConsultaAcertoPendente);
      if (!q) return invalida(c);
      const pendente = await acertos.pendente(lojaDa(c).id, q.visitante);
      if (!pendente) {
        c.header("Cache-Control", CACHE_SEM_ACERTO);
        return responderErro(c, "acerto_nao_encontrado", 404);
      }
      return c.json(pendente);
    });

    app.post("/acerto", async (c) => {
      const acao = await corpo(c, AcaoNoAcerto);
      if (!acao) return invalida(c);
      if (!(await acertos.registrar(lojaDa(c).id, acao))) return responderErro(c, "acerto_nao_encontrado", 404);
      return c.body(null, 204);
    });
  }

  return app;
}
