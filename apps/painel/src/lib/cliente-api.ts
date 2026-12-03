// Cliente das rotas `/v1/painel/*` da API (docs/arquitetura.md, "Rotas da API"). O painel não lê o
// banco: todo dado vem da API com o access token da sessão do Supabase Auth, e a API decide o que a
// sessão pode ver (Lojista só a própria Loja, Admin tone todas). Sem dependência do Next, para testar
// sem servidor; quem liga a sessão é `lib/api.ts`.
//
// As seções novas do painel (#28 Resultados, #29 Tons e âncoras, #30 Aparência e instalação) entram
// aqui como métodos, com o contrato de `@tone/contracts`; as do Admin tone (#31), em `admin`.
import {
  CodigoErro,
  type ConfigDaLoja,
  type CorpoAparencia,
  type CorpoImportacaoDeCatalogo,
  type CorpoMapeamento,
  type CorpoNovaLoja,
  type CorpoTomDaCuradoria,
  RespostaAncorasDoPainel,
  RespostaAparencia,
  RespostaCatalogo,
  RespostaConfigDaLoja,
  RespostaConvite,
  RespostaEquipe,
  RespostaImportacaoDeCatalogo,
  RespostaInstalacao,
  RespostaLinhaDaCuradoria,
  RespostaLinhasDaCuradoria,
  RespostaLojaDoPainel,
  RespostaLojasDoAdmin,
  RespostaLojasDoPainel,
  RespostaNovaLoja,
  RespostaResultados,
  RespostaTonsDoPainel,
  RespostaUso,
  type SlugLoja,
} from "@tone/contracts";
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

type Init = { method?: string; corpo?: unknown; prazoMs?: number };

/** Prazo de cada chamada: o painel mostra erro em vez de ficar esperando. */
const PRAZO_MS = 8000;
/**
 * Importação de catálogo: a API lê a loja devagar (um pedido por segundo, `@tone/catalog`), então o
 * prazo é bem maior. Precisa caber no tempo de função da Vercel.
 */
export const PRAZO_IMPORTACAO_MS = 55_000;

export function criarClienteApi({ urlApi, token, buscar = fetch }: ConfigClienteApi) {
  const base = urlApi.replace(/\/+$/, "");

  /** Faz a chamada; resposta de erro (ou rede fora) vira ErroApi. */
  async function chamar(caminho: string, init: Init = {}): Promise<Response> {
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
        signal: AbortSignal.timeout(init.prazoMs ?? PRAZO_MS),
      });
    } catch {
      throw new ErroApi(0, "erro_interno");
    }
    if (!r.ok) {
      const corpo = (await r.json().catch(() => null)) as { erro?: unknown } | null;
      const codigo = CodigoErro.safeParse(corpo?.erro);
      throw new ErroApi(r.status, codigo.success ? codigo.data : "erro_interno");
    }
    return r;
  }

  /** Chamada com corpo de resposta, conferido pelo contrato. */
  async function pedir<T>(caminho: string, esquema: z.ZodType<T>, init?: Init): Promise<T> {
    const r = await chamar(caminho, init);
    const dados = esquema.safeParse(await r.json().catch(() => null));
    if (!dados.success) throw new ErroApi(r.status, "erro_interno");
    return dados.data;
  }

  const daLoja = (loja: SlugLoja) => `loja=${encodeURIComponent(loja)}`;

  return {
    /** Lojas que a sessão abre (Admin tone: todas) e se ela é Admin tone. */
    lojas: () => pedir("/lojas", RespostaLojasDoPainel),
    /** A Loja aberta, para o cabeçalho; 403 se a sessão não abre esta Loja. */
    loja: (loja: SlugLoja) => pedir(`/loja?${daLoja(loja)}`, RespostaLojaDoPainel),
    tons: (loja: SlugLoja) => pedir(`/tons?${daLoja(loja)}`, RespostaTonsDoPainel),
    ancoras: (loja: SlugLoja) => pedir(`/ancoras?${daLoja(loja)}`, RespostaAncorasDoPainel),
    equipe: (loja: SlugLoja) => pedir(`/equipe?${daLoja(loja)}`, RespostaEquipe),
    convidar: (loja: SlugLoja, email: string) =>
      pedir(`/equipe?${daLoja(loja)}`, RespostaConvite, { method: "POST", corpo: { email } }),
    /** Resultados do período (`de`/`ate` `AAAA-MM-DD`; faltando, os últimos 30 dias). */
    resultados: (loja: SlugLoja, periodo: { de?: string; ate?: string } = {}) => {
      const q = new URLSearchParams({ loja });
      if (periodo.de) q.set("de", periodo.de);
      if (periodo.ate) q.set("ate", periodo.ate);
      return pedir(`/resultados?${q}`, RespostaResultados);
    },
    aparencia: (loja: SlugLoja) => pedir(`/aparencia?${daLoja(loja)}`, RespostaAparencia),
    salvarAparencia: (loja: SlugLoja, aparencia: CorpoAparencia) =>
      pedir(`/aparencia?${daLoja(loja)}`, RespostaAparencia, { method: "PUT", corpo: aparencia }),
    instalacao: (loja: SlugLoja) => pedir(`/instalacao?${daLoja(loja)}`, RespostaInstalacao),
    /** Recomendações cobradas nos últimos meses e a Faixa. */
    uso: (loja: SlugLoja) => pedir(`/uso?${daLoja(loja)}`, RespostaUso),
    remover: async (loja: SlugLoja, conta: string): Promise<void> => {
      await chamar(`/equipe/${encodeURIComponent(conta)}?${daLoja(loja)}`, { method: "DELETE" });
    },

    // Ferramenta do Admin tone (#31): só responde a quem está em `admins_tone` (Lojista: 403).
    admin: {
      lojas: () => pedir("/admin/lojas", RespostaLojasDoAdmin),
      criarLoja: (corpo: CorpoNovaLoja) => pedir("/admin/lojas", RespostaNovaLoja, { method: "POST", corpo }),
      config: (loja: SlugLoja) => pedir(`/admin/config?${daLoja(loja)}`, RespostaConfigDaLoja),
      salvarConfig: (loja: SlugLoja, config: ConfigDaLoja) =>
        pedir(`/admin/config?${daLoja(loja)}`, RespostaConfigDaLoja, { method: "PUT", corpo: config }),
      catalogo: (loja: SlugLoja) => pedir(`/admin/catalogo?${daLoja(loja)}`, RespostaCatalogo),
      importar: (loja: SlugLoja, corpo: CorpoImportacaoDeCatalogo) =>
        pedir(`/admin/catalogo/importacao?${daLoja(loja)}`, RespostaImportacaoDeCatalogo, {
          method: "POST",
          corpo,
          prazoMs: PRAZO_IMPORTACAO_MS,
        }),
      mapearProduto: async (loja: SlugLoja, produto: string, mapa: CorpoMapeamento): Promise<void> => {
        await chamar(`/admin/produtos/${encodeURIComponent(produto)}?${daLoja(loja)}`, { method: "PUT", corpo: mapa });
      },
      ativarLinha: async (loja: SlugLoja, linha: string, ativa: boolean): Promise<void> => {
        await chamar(`/admin/linhas/${encodeURIComponent(linha)}?${daLoja(loja)}`, { method: "PUT", corpo: { ativa } });
      },
    },
    /** Curadoria de cor e Biblioteca de âncoras (#32), só Admin tone (Lojista: 403). */
    curadoria: {
      biblioteca: () => pedir("/admin/curadoria/biblioteca", RespostaLinhasDaCuradoria),
      linhas: (loja: SlugLoja) => pedir(`/admin/curadoria/linhas?${daLoja(loja)}`, RespostaLinhasDaCuradoria),
      linha: (linha: string) => pedir(`/admin/curadoria/linhas/${encodeURIComponent(linha)}`, RespostaLinhaDaCuradoria),
      salvarTom: (tom: string, corpo: CorpoTomDaCuradoria) =>
        pedir(`/admin/curadoria/tons/${encodeURIComponent(tom)}`, RespostaLinhaDaCuradoria, { method: "PUT", corpo }),
      ativarLinha: (linha: string, ativa: boolean) =>
        pedir(`/admin/curadoria/linhas/${encodeURIComponent(linha)}`, RespostaLinhaDaCuradoria, {
          method: "PUT",
          corpo: { ativa },
        }),
    },
  };
}

export type ClienteApi = ReturnType<typeof criarClienteApi>;
