// `GET /l/{loja}.js` (RF-101, issue #16): o loader com a config da Loja embutida. Carregado por
// `<script async>` na página da Loja, então sem CORS; o limite por IP segura quem varre slugs. A
// config sai de `lojas` (aparencia, seletores, controle_pct, id) e das URLs públicas da API e do
// Widget. Sem URL do Widget configurada, a Loja recebe um script que não faz nada.
import { SlugLoja } from "@tone/contracts";
import type { ConfigDeErros } from "@tone/contracts/erros";
import type { ConfigDoLoader, SeletoresDaLoja } from "@tone/contracts/loader";
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { montarScript, SCRIPT_DESLIGADO } from "@tone/loader/servir";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { z } from "zod";
import { responderErro } from "../erros.ts";
import type { LojaPublica, RepositorioLojas } from "../lojas/repositorio.ts";
import { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { AmbienteApi } from "../tipos.ts";

export type DepsLoader = {
  lojas: RepositorioLojas;
  loader: {
    /**
     * Por IP, separado do runtime: muitas Clientes atrás do mesmo NAT carregam o script em toda
     * página e não podem gastar a cota de `produto`/`eventos`. Padrão: 600 por minuto.
     */
    limite?: LimiteDeRequisicoes;
    /** O bundle minificado (`apps/loader/dist/loader.js`), lido uma vez na partida. */
    codigo: string;
    /** Origem pública da API; sem ela, a da requisição. */
    urlApi?: string;
    /** URL do Widget; sem ela, o loader sai desligado. */
    urlWidget?: string;
    /** Erros do loader para o Sentry, embutidos na config; ausente = desligado. */
    erros?: ConfigDeErros;
  };
};

/** Cache curto de CDN e navegador: Aparência salva aparece em até 5 minutos. */
const CACHE = "public, max-age=300";

const TEMA_PADRAO: TemaDoWidget = {
  cor_primaria: "#292420",
  cor_texto_primaria: "#ffffff",
  fonte: null,
  raio_px: 8,
  textos: {},
};

const Cor = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
/** Família de fonte em CSS: letras, números, espaço, vírgula, hífen e aspas. Nada de `;` ou `(`. */
const Fonte = z
  .string()
  .max(120)
  .regex(/^[\w\s,'"-]+$/);
const Seletor = z.string().min(1).max(300);

/**
 * `lojas.aparencia` é jsonb livre (o painel, #20, define a forma final): cada campo inválido ou
 * ausente cai no padrão, campo por campo, para uma Aparência meio errada não desligar a Loja.
 */
const Aparencia = z.object({
  cor_primaria: Cor.catch(TEMA_PADRAO.cor_primaria),
  cor_texto_primaria: Cor.catch(TEMA_PADRAO.cor_texto_primaria),
  fonte: Fonte.nullable().catch(null),
  raio_px: z.number().int().min(0).max(48).catch(TEMA_PADRAO.raio_px),
  textos: z.record(z.string().max(40), z.string().max(200)).catch({}),
});

const Seletores = z.object({
  botao: Seletor.optional().catch(undefined),
  posicao: z.enum(["antes", "depois"]).optional().catch(undefined),
  produto: Seletor.optional().catch(undefined),
});

/** Sem as chaves `undefined`, para o JSON embutido não carregar ruído. */
const semVazios = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** O jsonb como objeto; array, nulo ou escalar viram `{}`. */
const objeto = (v: unknown): object => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {});

export function temaDaAparencia(aparencia: unknown): TemaDoWidget {
  return Aparencia.parse(objeto(aparencia));
}

export function seletoresDaLoja(seletores: unknown): SeletoresDaLoja {
  return semVazios(Seletores.parse(objeto(seletores)));
}

export function configDoLoader(
  loja: LojaPublica,
  urls: { api: string; widget: string },
  erros?: ConfigDeErros,
): ConfigDoLoader {
  return {
    api: urls.api.replace(/\/+$/, ""),
    widget: urls.widget,
    loja: loja.slug,
    loja_id: loja.id,
    plataforma: loja.plataforma,
    controle_pct: loja.controlePct,
    tema: temaDaAparencia(loja.aparencia),
    seletores: seletoresDaLoja(loja.seletores),
    ...(erros ? { erros } : {}),
  };
}

export function rotasLoader(deps: DepsLoader) {
  const app = new Hono<AmbienteApi>();
  const limite = deps.loader.limite ?? new LimiteDeRequisicoes(600, 60_000);

  // Sem CDN na frente ainda (docs/decisoes.md): a própria API comprime (o orçamento é em gzip).
  app.get("/l/:arquivo", compress(), async (c) => {
    const arquivo = c.req.param("arquivo");
    const slug = SlugLoja.safeParse(arquivo.endsWith(".js") ? arquivo.slice(0, -3) : "");
    if (!slug.success) return responderErro(c, "loja_nao_encontrada", 404);

    const ip = c.req.header("fly-client-ip") ?? "sem-ip";
    if (!limite.contar(ip)) {
      c.header("Retry-After", String(limite.segundosAteLiberar(ip)));
      return responderErro(c, "limite_de_requisicoes", 429);
    }

    const loja = await deps.lojas.publicaPorSlug(slug.data);
    if (!loja) return responderErro(c, "loja_nao_encontrada", 404);

    c.header("Content-Type", "text/javascript; charset=utf-8");
    c.header("Cache-Control", CACHE);
    const { urlWidget, urlApi, codigo, erros } = deps.loader;
    if (!urlWidget) return c.body(SCRIPT_DESLIGADO);
    const config = configDoLoader(loja, { api: urlApi ?? new URL(c.req.url).origin, widget: urlWidget }, erros);
    return c.body(montarScript(codigo, config));
  });

  return app;
}
