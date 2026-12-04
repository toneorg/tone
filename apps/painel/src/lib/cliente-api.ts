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
  SlugLoja,
} from "@tone/contracts";
import type { z } from "zod";

/**
 * Por que a chamada falhou: `api` (a API respondeu erro), `rede` (nem chegou), `prazo` (passou de
 * `PRAZO_MS`), `contrato` (a resposta não bate com `@tone/contracts`) ou `slug` (Loja inválida na
 * URL, nem chamou a API).
 */
export type MotivoDaFalha = "api" | "rede" | "prazo" | "contrato" | "slug";

/** O que se sabe de uma chamada à API, para o log e o Sentry. Sem query string, corpo ou token. */
export type RegistroDeChamada = {
  metodo: string;
  /** O caminho sem a query (`/v1/painel/aparencia`). */
  rota: string;
  loja?: string;
  status: number;
  ms: number;
  /** O mesmo `x-request-id` que a API registra na linha `requisicao` dela. */
  request_id: string;
  motivo?: MotivoDaFalha;
  codigo?: CodigoErro;
  /** Contrato quebrado: os caminhos dos campos que não bateram (sem os valores). */
  campos_invalidos?: string;
};

/** Ids no caminho (uuid, número) viram `:id`, para o log e o Sentry agruparem por rota. */
const semIds = (rota: string) =>
  rota
    .split("/")
    .map((p) => (/^(\d+|[0-9a-f]{8}-[0-9a-f-]{27})$/i.test(decodeURIComponent(p)) ? ":id" : p))
    .join("/");

/** Resposta de erro da API (ou falha de rede/forma), com o código de `RespostaErro`. */
export class ErroApi extends Error {
  override name = "ErroApi";
  readonly registro?: RegistroDeChamada;
  constructor(
    readonly status: number,
    readonly codigo: CodigoErro,
    registro?: RegistroDeChamada,
  ) {
    super(
      registro
        ? `API: ${registro.motivo ?? "api"} ${status} (${codigo}) em ${registro.metodo} ${registro.rota}`
        : `API respondeu ${status} (${codigo})`,
    );
    this.registro = registro;
  }
}

export type ConfigClienteApi = {
  /** Base da API (ex.: `https://tone-api.fly.dev`). */
  urlApi: string;
  /** Access token da sessão do Supabase Auth. */
  token: string;
  buscar?: typeof fetch;
  /** Chamado ao fim de cada chamada, com o erro que vai ser lançado, se houver. */
  registrar?: (r: RegistroDeChamada, erro?: ErroApi) => void;
};

type Init = { method?: string; corpo?: unknown; prazoMs?: number };

/** Prazo de cada chamada: o painel mostra erro em vez de ficar esperando. */
const PRAZO_MS = 8000;
/**
 * Importação de catálogo: a API lê a loja devagar (um pedido por segundo, `@tone/catalog`), então o
 * prazo é bem maior. Precisa caber no tempo de função da Vercel.
 */
export const PRAZO_IMPORTACAO_MS = 55_000;

export function criarClienteApi({ urlApi, token, buscar = fetch, registrar }: ConfigClienteApi) {
  const base = urlApi.replace(/\/+$/, "");

  /** Fecha o registro da chamada, avisa quem registra e devolve o erro (se houve). */
  function concluir(r: RegistroDeChamada, falha?: { status: number; codigo: CodigoErro; motivo: MotivoDaFalha }) {
    const registro: RegistroDeChamada = falha ? { ...r, ...falha } : r;
    const erro = falha ? new ErroApi(falha.status, falha.codigo, registro) : undefined;
    registrar?.(registro, erro);
    return erro;
  }

  /** Faz a chamada; resposta de erro (ou rede fora) vira ErroApi. */
  async function chamar(caminho: string, init: Init = {}): Promise<{ r: Response; registro: RegistroDeChamada }> {
    const [rota = caminho, query = ""] = caminho.split("?");
    const metodo = init.method ?? "GET";
    const loja = new URLSearchParams(query).get("loja") ?? undefined;
    const registro: RegistroDeChamada = {
      metodo,
      rota: `/v1/painel${semIds(rota)}`,
      loja,
      status: 0,
      ms: 0,
      request_id: crypto.randomUUID(),
    };
    // Um caminho como `/favicon.ico` cai na rota `[loja]`: sem slug válido, é página não encontrada.
    if (loja !== undefined && !SlugLoja.safeParse(loja).success) {
      throw new ErroApi(404, "nao_encontrado", { ...registro, loja: undefined, motivo: "slug" });
    }
    const inicio = performance.now();
    const prazoMs = init.prazoMs ?? PRAZO_MS;
    let r: Response;
    try {
      r = await buscar(`${base}/v1/painel${caminho}`, {
        method: metodo,
        headers: {
          authorization: `Bearer ${token}`,
          "x-request-id": registro.request_id,
          ...(init.corpo === undefined ? {} : { "content-type": "application/json" }),
        },
        body: init.corpo === undefined ? undefined : JSON.stringify(init.corpo),
        cache: "no-store",
        signal: AbortSignal.timeout(prazoMs),
      });
    } catch (e) {
      registro.ms = Math.round(performance.now() - inicio);
      const motivo = e instanceof Error && e.name === "TimeoutError" ? "prazo" : "rede";
      throw concluir(registro, { status: 0, codigo: "erro_interno", motivo });
    }
    registro.ms = Math.round(performance.now() - inicio);
    registro.status = r.status;
    // A API devolve o id que recebeu; se trocou (id recusado), vale o dela, que é o do log.
    registro.request_id = r.headers.get("x-request-id") ?? registro.request_id;
    if (!r.ok) {
      const corpo = (await r.json().catch(() => null)) as { erro?: unknown } | null;
      const codigo = CodigoErro.safeParse(corpo?.erro);
      throw concluir(registro, {
        status: r.status,
        codigo: codigo.success ? codigo.data : "erro_interno",
        motivo: "api",
      });
    }
    return { r, registro };
  }

  /** Chamada sem corpo de resposta. */
  async function enviar(caminho: string, init?: Init): Promise<void> {
    const { registro } = await chamar(caminho, init);
    concluir(registro);
  }

  /** Chamada com corpo de resposta, conferido pelo contrato. */
  async function pedir<T>(caminho: string, esquema: z.ZodType<T>, init?: Init): Promise<T> {
    const { r, registro } = await chamar(caminho, init);
    const dados = esquema.safeParse(await r.json().catch(() => null));
    if (!dados.success) {
      // Só os caminhos dos campos: os valores podem ter e-mail da equipe ou nome de Loja.
      const campos = [...new Set(dados.error.issues.map((i) => i.path.join(".") || "(raiz)"))].slice(0, 10);
      registro.campos_invalidos = campos.join(",");
      throw concluir(registro, { status: r.status, codigo: "erro_interno", motivo: "contrato" });
    }
    concluir(registro);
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
      await enviar(`/equipe/${encodeURIComponent(conta)}?${daLoja(loja)}`, { method: "DELETE" });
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
        await enviar(`/admin/produtos/${encodeURIComponent(produto)}?${daLoja(loja)}`, { method: "PUT", corpo: mapa });
      },
      ativarLinha: async (loja: SlugLoja, linha: string, ativa: boolean): Promise<void> => {
        await enviar(`/admin/linhas/${encodeURIComponent(linha)}?${daLoja(loja)}`, { method: "PUT", corpo: { ativa } });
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
