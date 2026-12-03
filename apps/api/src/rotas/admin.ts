// Ferramenta do Admin tone no painel (RF-901, RF-902, issue #31), montada em `/v1/painel/admin` depois
// da sessão do painel (`rotas/painel.ts`). Só quem está em `admins_tone`; Lojista recebe 403.
//
//   GET  /lojas                            → 200 `RespostaLojasDoAdmin` (resumo sem a Loja demo)
//   POST /lojas               CorpoNovaLoja → 201 `RespostaNovaLoja` | 409 slug_em_uso
//   GET  /config?loja=                     → 200 `RespostaConfigDaLoja`
//   PUT  /config?loja=        ConfigDaLoja → 200 `RespostaConfigDaLoja` | 409 loja_sem_produto_no_ar
//   POST /catalogo/importacao?loja=  CorpoImportacaoDeCatalogo → 200 `RespostaImportacaoDeCatalogo`
//                                            | 409 shopify_nao_instalado | 502 catalogo_indisponivel
//   GET  /catalogo?loja=                   → 200 `RespostaCatalogo`
//   PUT  /produtos/{id}?loja= CorpoMapeamento → 204 | 404 | 400 Linha de outra Loja ou Tom fora da Linha
//   PUT  /linhas/{id}?loja=   CorpoLinha   → 204 | 404 | 409 linha_sem_cor
//   *    /curadoria/*                      → Curadoria de cor e Biblioteca de âncoras (#32, `rotas/curadoria.ts`)
import {
  ConfigDaLoja,
  CorpoImportacaoDeCatalogo,
  CorpoLinha,
  CorpoMapeamento,
  CorpoNovaLoja,
  type RespostaConfigDaLoja,
  type RespostaImportacaoDeCatalogo,
  type RespostaNovaLoja,
} from "@tone/contracts";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { RepositorioCatalogo } from "../admin/catalogo.ts";
import type { RepositorioCuradoria } from "../admin/curadoria.ts";
import type { RepositorioImportacao } from "../admin/gravar-importacao.ts";
import {
  type CatalogoLido,
  ErroDeCatalogo,
  type FonteDaImportacao,
  lerCatalogo,
  type PedidoDeLeitura,
  planoDeImportacao,
  urlDeCatalogoAceita,
} from "../admin/importacao.ts";
import type { RepositorioLojasDoAdmin } from "../admin/lojas.ts";
import { responderErro } from "../erros.ts";
import type { Log } from "../log.ts";
import type { RepositorioAcesso } from "../lojas/acesso.ts";
import type { AmbienteApi } from "../tipos.ts";
import { rotasCuradoria } from "./curadoria.ts";
import { exigirLojaDaSessao, lojaDa, usuarioDa } from "./sessao-loja.ts";

export type DepsAdmin = {
  lojas: RepositorioLojasDoAdmin;
  catalogo: RepositorioCatalogo;
  importacao: RepositorioImportacao;
  /** Lê o catálogo da loja (padrão: `lerCatalogo`, com o fetch educado de `@tone/catalog`). */
  lerCatalogo?: (pedido: PedidoDeLeitura) => Promise<CatalogoLido>;
  /** Token válido da Admin API da Shopify (`shopify/tokens.ts`); sem ele, `shopify_admin` responde 409. */
  tokenShopify?: (shop: string) => Promise<string | null>;
  /** Origem pública da API, para o `<script>` da Loja; sem ela, `script` vem `null`. */
  urlApi?: string;
  /**
   * Chamado depois de salvar a configuração, com o slug: esquece a Loja no cache da API, para
   * domínios, Grupo de controle, seletores e status valerem já na próxima requisição.
   */
  aoSalvarConfig?: (slug: string) => void;
  /** Curadoria de cor e Biblioteca de âncoras (#32); sem ela, `/curadoria/*` responde 404. */
  curadoria?: RepositorioCuradoria;
};

/** Caminhos que agem sobre uma Loja (`?loja=`). `/x/*` cobre também `/x`. */
const ROTAS_DA_LOJA = ["/config", "/catalogo/*", "/produtos/*", "/linhas/*"];

/** Itens de listas longas que a resposta da importação devolve (o resto fica só na contagem). */
const MAX_LISTA = 50;

const Id = z.uuid();

/** Corpo JSON conferido pelo esquema, ou `null` (a rota responde 400). */
async function corpo<T>(c: Context<AmbienteApi>, esquema: z.ZodType<T>): Promise<T | null> {
  const r = esquema.safeParse(await c.req.json().catch(() => null));
  return r.success ? r.data : null;
}

function exigirAdmin(acesso: RepositorioAcesso): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    if (!(await acesso.ehAdmin(usuarioDa(c)))) return responderErro(c, "proibido", 403);
    return next();
  };
}

/**
 * Falha da loja ao responder (recusa, catálogo ilegível, rede ou prazo), não da tone. Do `TypeError`,
 * só o do `fetch` sem resposta: um bug da tone no meio da leitura também é `TypeError` e tem de subir.
 */
const ehFalhaDaLoja = (e: unknown) =>
  e instanceof ErroDeCatalogo ||
  (e instanceof TypeError && e.message === "fetch failed") ||
  (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError"));

export function rotasAdmin(deps: DepsAdmin, acesso: RepositorioAcesso, log: Log) {
  const app = new Hono<AmbienteApi>();
  const ler = deps.lerCatalogo ?? ((pedido: PedidoDeLeitura) => lerCatalogo(pedido));

  async function respostaConfig(c: Context<AmbienteApi>, status: ContentfulStatusCode = 200) {
    const { id, slug } = lojaDa(c);
    const resposta: RespostaConfigDaLoja = {
      slug,
      ...(await deps.lojas.config(id)),
      script: deps.urlApi ? `${deps.urlApi.replace(/\/+$/, "")}/l/${slug}.js` : null,
    };
    c.header("Cache-Control", "private, no-store");
    return c.json(resposta, status);
  }

  /** A fonte da importação, ou o erro pronto. */
  async function fonteDa(
    c: Context<AmbienteApi>,
    pedido: CorpoImportacaoDeCatalogo,
  ): Promise<FonteDaImportacao | Response> {
    if (pedido.fonte === "url") {
      if (!urlDeCatalogoAceita(pedido.url)) return responderErro(c, "requisicao_invalida", 400);
      return { url: pedido.url, plataforma: pedido.plataforma };
    }
    const shop = await deps.lojas.shopInstalado(lojaDa(c).id);
    const token = shop && deps.tokenShopify ? await deps.tokenShopify(shop) : null;
    if (!shop || !token) return responderErro(c, "shopify_nao_instalado", 409);
    return { shop, token };
  }

  /** Lê o catálogo da loja, ou o 502 pronto quando a falha é dela. */
  async function lerDaLoja(
    c: Context<AmbienteApi>,
    fonte: FonteDaImportacao,
    pedido: CorpoImportacaoDeCatalogo,
  ): Promise<CatalogoLido | Response> {
    try {
      return await ler({
        fonte,
        titulo: pedido.titulo,
        tonsPorProduto: pedido.tons_por_produto,
        codigo: pedido.codigo,
        nome: pedido.nome,
      });
    } catch (e) {
      if (!ehFalhaDaLoja(e)) throw e;
      log.erro("admin_importacao_falhou", {
        loja: lojaDa(c).slug,
        tipo: e instanceof Error ? e.name : typeof e,
        status: e instanceof ErroDeCatalogo ? (e.status ?? undefined) : undefined,
      });
      return responderErro(c, "catalogo_indisponivel", 502);
    }
  }

  app.use("*", exigirAdmin(acesso));
  for (const caminho of ROTAS_DA_LOJA) app.use(caminho, exigirLojaDaSessao(acesso));
  app.use("*", async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) c.header("Cache-Control", "private, no-store");
  });

  if (deps.curadoria) app.route("/curadoria", rotasCuradoria(deps.curadoria, acesso, log));

  app.get("/lojas", async (c) => c.json(await deps.lojas.listar()));

  app.post("/lojas", async (c) => {
    const nova = await corpo(c, CorpoNovaLoja);
    if (!nova) return responderErro(c, "requisicao_invalida", 400);
    if ((await deps.lojas.criar(nova)) === "slug_em_uso") return responderErro(c, "slug_em_uso", 409);
    log.info("admin_loja_criada", { loja: nova.slug, por: usuarioDa(c) });
    const resposta: RespostaNovaLoja = { slug: nova.slug };
    return c.json(resposta, 201);
  });

  app.get("/config", (c) => respostaConfig(c));

  app.put("/config", async (c) => {
    const config = await corpo(c, ConfigDaLoja);
    if (!config) return responderErro(c, "requisicao_invalida", 400);
    if ((await deps.lojas.salvarConfig(lojaDa(c).id, config)) === "sem_produto_no_ar") {
      return responderErro(c, "loja_sem_produto_no_ar", 409);
    }
    deps.aoSalvarConfig?.(lojaDa(c).slug);
    log.info("admin_config_salva", { loja: lojaDa(c).slug, por: usuarioDa(c), status: config.status });
    return respostaConfig(c);
  });

  app.post("/catalogo/importacao", async (c) => {
    const pedido = await corpo(c, CorpoImportacaoDeCatalogo);
    if (!pedido) return responderErro(c, "requisicao_invalida", 400);
    const fonte = await fonteDa(c, pedido);
    if (fonte instanceof Response) return fonte;
    const lido = await lerDaLoja(c, fonte, pedido);
    if (lido instanceof Response) return lido;
    const plano = planoDeImportacao(lido, await deps.lojas.nome(lojaDa(c).id));
    const gravado = await deps.importacao.gravar(lojaDa(c).id, plano);
    log.info("admin_importacao", {
      loja: lojaDa(c).slug,
      por: usuarioDa(c),
      produtos_lidos: lido.produtosLidos,
      linhas: gravado.linhas.novos,
      tons: gravado.tons.novos,
      variantes: gravado.variantes.novos,
    });
    const resposta: RespostaImportacaoDeCatalogo = {
      produtos_lidos: lido.produtosLidos,
      ...gravado,
      avisos: plano.avisos.slice(0, MAX_LISTA),
      ignorados: lido.ignorados.slice(0, MAX_LISTA),
    };
    return c.json(resposta);
  });

  app.get("/catalogo", async (c) => c.json(await deps.catalogo.catalogo(lojaDa(c).id)));

  app.put("/produtos/:id", async (c) => {
    const id = Id.safeParse(c.req.param("id"));
    if (!id.success) return responderErro(c, "nao_encontrado", 404);
    const mapa = await corpo(c, CorpoMapeamento);
    if (!mapa) return responderErro(c, "requisicao_invalida", 400);
    const desfecho = await deps.catalogo.mapearProduto(lojaDa(c).id, id.data, mapa);
    if (desfecho === "produto_nao_encontrado") return responderErro(c, "nao_encontrado", 404);
    if (desfecho !== "ok") return responderErro(c, "requisicao_invalida", 400);
    return c.body(null, 204);
  });

  app.put("/linhas/:id", async (c) => {
    const id = Id.safeParse(c.req.param("id"));
    if (!id.success) return responderErro(c, "nao_encontrado", 404);
    const pedido = await corpo(c, CorpoLinha);
    if (!pedido) return responderErro(c, "requisicao_invalida", 400);
    const desfecho = await deps.catalogo.ativarLinha(lojaDa(c).id, id.data, pedido.ativa);
    if (desfecho === "linha_nao_encontrada") return responderErro(c, "nao_encontrado", 404);
    if (desfecho === "sem_cor") return responderErro(c, "linha_sem_cor", 409);
    log.info("admin_linha", { loja: lojaDa(c).slug, por: usuarioDa(c), linha: id.data, ativa: pedido.ativa });
    return c.body(null, 204);
  });

  return app;
}
