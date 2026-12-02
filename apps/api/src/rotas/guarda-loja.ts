// Guarda das rotas do runtime público (RNF-10): limite por IP + Loja, Loja existente e ativa, e CORS
// só para os domínios da Loja. A Loja vem do caminho (`/v1/lojas/:loja/…`) ou de `?loja=`, para que
// o preflight (OPTIONS, sem corpo) também saiba qual Loja conferir.
import { SlugLoja } from "@tone/contracts";
import type { Context, MiddlewareHandler } from "hono";
import { responderErro } from "../erros.ts";
import type { RepositorioLojas } from "../lojas/repositorio.ts";
import { cabecalhosCors, origemPermitida } from "../seguranca/cors.ts";
import type { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { AmbienteApi } from "../tipos.ts";

export type DepsGuarda = {
  lojas: RepositorioLojas;
  limite: {
    /** Por IP, antes de ir ao banco: segura quem varre slugs inventados. */
    porIp: LimiteDeRequisicoes;
    /** Por IP numa Loja existente. */
    porLoja: LimiteDeRequisicoes;
  };
  origensTone: readonly string[];
};

export function guardaDaLoja(deps: DepsGuarda): MiddlewareHandler<AmbienteApi> {
  const passou = (limite: LimiteDeRequisicoes, chave: string, c: Context<AmbienteApi>) => {
    if (limite.contar(chave)) return true;
    c.header("Retry-After", String(limite.segundosAteLiberar(chave)));
    return false;
  };

  return async (c, next) => {
    // A resposta depende do Origin em todos os casos (com, sem, recusado): caches na frente precisam saber.
    c.header("Vary", "Origin");
    const slug = SlugLoja.safeParse(c.req.param("loja") ?? c.req.query("loja"));
    if (!slug.success) return responderErro(c, "loja_nao_encontrada", 404);

    // O proxy do Fly sempre preenche Fly-Client-IP com o IP de quem chamou.
    const ip = c.req.header("fly-client-ip") ?? "sem-ip";
    if (!passou(deps.limite.porIp, ip, c)) return responderErro(c, "limite_de_requisicoes", 429);

    const loja = await deps.lojas.publicaPorSlug(slug.data);
    if (!loja) return responderErro(c, "loja_nao_encontrada", 404);
    if (!passou(deps.limite.porLoja, `${ip}|${loja.id}`, c)) return responderErro(c, "limite_de_requisicoes", 429);

    const origem = c.req.header("origin");
    if (origem) {
      if (!origemPermitida(origem, loja.dominios, deps.origensTone)) {
        return responderErro(c, "origem_nao_permitida", 403);
      }
      for (const [nome, valor] of Object.entries(cabecalhosCors(origem))) c.header(nome, valor);
    }
    if (c.req.method === "OPTIONS") return c.body(null, 204);

    c.set("loja", loja);
    await next();
  };
}
