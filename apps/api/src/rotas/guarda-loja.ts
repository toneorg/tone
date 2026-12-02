// Guarda das rotas do runtime público (RNF-10): limite por IP + Loja, Loja existente e ativa, e CORS
// só para os domínios da Loja. A Loja vem do caminho (`/v1/lojas/:loja/…`) ou de `?loja=`, para que
// o preflight (OPTIONS, sem corpo) também saiba qual Loja conferir.
import { SlugLoja } from "@tone/contracts";
import type { MiddlewareHandler } from "hono";
import { responderErro } from "../erros.ts";
import type { RepositorioLojas } from "../lojas/repositorio.ts";
import { cabecalhosCors, origemPermitida } from "../seguranca/cors.ts";
import type { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { AmbienteApi } from "../tipos.ts";

export type DepsGuarda = {
  lojas: RepositorioLojas;
  limite: LimiteDeRequisicoes;
  origensTone: readonly string[];
};

export function guardaDaLoja(deps: DepsGuarda): MiddlewareHandler<AmbienteApi> {
  return async (c, next) => {
    const slug = SlugLoja.safeParse(c.req.param("loja") ?? c.req.query("loja"));
    if (!slug.success) return responderErro(c, "loja_nao_encontrada", 404);

    // O proxy do Fly sempre preenche Fly-Client-IP com o IP de quem chamou.
    const chave = `${c.req.header("fly-client-ip") ?? "sem-ip"}|${slug.data}`;
    if (!deps.limite.contar(chave)) {
      c.header("Retry-After", String(deps.limite.segundosAteLiberar(chave)));
      return responderErro(c, "limite_de_requisicoes", 429);
    }

    const loja = await deps.lojas.publicaPorSlug(slug.data);
    if (!loja) return responderErro(c, "loja_nao_encontrada", 404);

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
