// Cliente das rotas `/v1/painel/*` da API (docs/arquitetura.md, "Rotas da API"). O painel não lê o
// banco: todo dado vem da API com o access token da sessão do Supabase Auth, e a API decide o que a
// sessão pode ver (Lojista só a própria Loja, Admin tone todas). Sem dependência do Next, para testar
// sem servidor; quem liga a sessão é `lib/api.ts`.
//
// As seções novas do painel (#28 Resultados, #29 Tons e âncoras, #30 Aparência e instalação) entram
// aqui como métodos, com o contrato de `@tone/contracts`.
import { CodigoErro, RespostaConvite, RespostaEquipe, RespostaLojasDoPainel, type SlugLoja } from "@tone/contracts";
import type { z } from "zod";

/** Resposta de erro da API (ou falha de rede/forma), com o código de `RespostaErro`. */
export class ErroApi extends Error {
  override name = "ErroApi";
  constructor(
    readonly status: number,
    readonly codigo: CodigoErro,
  ) {
    super(`API respondeu ${status} (${codigo})`);
  }
}

export type ConfigClienteApi = {
  /** Base da API (ex.: `https://tone-api.fly.dev`). */
  urlApi: string;
  /** Access token da sessão do Supabase Auth. */
  token: string;
  buscar?: typeof fetch;
};

/** Prazo de cada chamada: o painel mostra erro em vez de ficar esperando. */
const PRAZO_MS = 8000;

export function criarClienteApi({ urlApi, token, buscar = fetch }: ConfigClienteApi) {
  const base = urlApi.replace(/\/+$/, "");

  async function pedir<T>(
    caminho: string,
    esquema: z.ZodType<T> | null,
    init: { method?: string; corpo?: unknown } = {},
  ): Promise<T> {
    let r: Response;
    try {
      r = await buscar(`${base}/v1/painel${caminho}`, {
        method: init.method ?? "GET",
        headers: {
          authorization: `Bearer ${token}`,
          ...(init.corpo === undefined ? {} : { "content-type": "application/json" }),
        },
        body: init.corpo === undefined ? undefined : JSON.stringify(init.corpo),
        cache: "no-store",
        signal: AbortSignal.timeout(PRAZO_MS),
      });
    } catch {
      throw new ErroApi(0, "erro_interno");
    }
    if (!r.ok) {
      const corpo = (await r.json().catch(() => null)) as { erro?: unknown } | null;
      const codigo = CodigoErro.safeParse(corpo?.erro);
      throw new ErroApi(r.status, codigo.success ? codigo.data : "erro_interno");
    }
    if (esquema === null) return undefined as T;
    const dados = esquema.safeParse(await r.json().catch(() => null));
    if (!dados.success) throw new ErroApi(r.status, "erro_interno");
    return dados.data;
  }

  const daLoja = (loja: SlugLoja) => `loja=${encodeURIComponent(loja)}`;

  return {
    /** Lojas que a sessão abre (Admin tone: todas) e se ela é Admin tone. */
    lojas: () => pedir("/lojas", RespostaLojasDoPainel),
    equipe: (loja: SlugLoja) => pedir(`/equipe?${daLoja(loja)}`, RespostaEquipe),
    convidar: (loja: SlugLoja, email: string) =>
      pedir(`/equipe?${daLoja(loja)}`, RespostaConvite, { method: "POST", corpo: { email } }),
    remover: (loja: SlugLoja, conta: string) =>
      pedir(`/equipe/${encodeURIComponent(conta)}?${daLoja(loja)}`, null, { method: "DELETE" }),
  };
}

export type ClienteApi = ReturnType<typeof criarClienteApi>;
