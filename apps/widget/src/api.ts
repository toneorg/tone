// Cliente do runtime público (`/v1/lojas/{loja}/…`, apps/api/src/rotas/runtime.ts). Só tipos de
// @tone/contracts: a validação de entrada fica na API, e o zod não entra no bundle do Widget.
import type {
  EntradaDaRecomendacao,
  LoteDeEventos,
  PedidoDeRecomendacao,
  RespostaAncoras,
  RespostaErro,
  RespostaRecomendacao,
  TipoDeEvento,
} from "@tone/contracts";
import type { Parametros } from "./parametros.ts";

/** Tempo máximo de uma chamada; passou disso, o Widget mostra erro com "Tentar de novo". */
const TEMPO_MAXIMO_MS = 8000;

export class ErroApi extends Error {
  constructor(
    /** Código de `RespostaErro`, ou `sem_conexao` quando a resposta nem chegou. */
    readonly codigo: RespostaErro["erro"] | "sem_conexao",
    readonly status: number,
  ) {
    super(codigo);
  }
}

export interface Api {
  ancoras(q: string, sinal?: AbortSignal): Promise<RespostaAncoras>;
  recomendar(entrada: EntradaDaRecomendacao, consentimento: boolean): Promise<RespostaRecomendacao>;
  apagarPerfil(): Promise<void>;
  /** Fire-and-forget: falha de evento nunca atrapalha a Cliente. */
  evento(tipo: TipoDeEvento, extra?: { recomendacao?: string }): void;
}

export function criarApi(base: string, p: Parametros, fetcher: typeof fetch = fetch): Api {
  const raiz = `${base.replace(/\/$/, "")}/v1/lojas/${encodeURIComponent(p.loja)}`;

  async function chamar<T>(caminho: string, init: RequestInit = {}, sinal?: AbortSignal): Promise<T> {
    // O prazo cobre a resposta inteira (cabeçalhos e corpo); o sinal de fora cancela a busca velha.
    // Sem `AbortSignal.any`/`timeout`, que faltam no Safari do iOS 16.
    const controle = new AbortController();
    const abortar = () => controle.abort();
    const relogio = setTimeout(abortar, TEMPO_MAXIMO_MS);
    if (sinal?.aborted) abortar();
    sinal?.addEventListener("abort", abortar);
    let res: Response;
    let corpo: (T & Partial<RespostaErro>) | null;
    try {
      res = await fetcher(`${raiz}${caminho}`, {
        ...init,
        signal: controle.signal,
        headers: init.body ? { "Content-Type": "application/json" } : undefined,
        credentials: "omit",
      });
      if (res.status === 204) return undefined as T;
      corpo = (await res.json().catch(() => null)) as (T & Partial<RespostaErro>) | null;
    } catch {
      throw new ErroApi("sem_conexao", 0);
    } finally {
      clearTimeout(relogio);
      sinal?.removeEventListener("abort", abortar);
    }
    if (!res.ok || corpo === null) throw new ErroApi(corpo?.erro ?? "erro_interno", res.status);
    return corpo;
  }

  return {
    ancoras: (q, sinal) => chamar(`/ancoras?q=${encodeURIComponent(q)}`, {}, sinal),

    recomendar(entrada, consentimento) {
      const pedido: PedidoDeRecomendacao = {
        visitante: p.visitante,
        ...(p.cliente ? { cliente: p.cliente } : {}),
        linha: p.linha,
        consentimento,
        entrada,
      };
      return chamar("/recomendacoes", { method: "POST", body: JSON.stringify(pedido) });
    },

    apagarPerfil: () => chamar(`/perfil?visitante=${encodeURIComponent(p.visitante)}`, { method: "DELETE" }),

    evento(tipo, extra = {}) {
      const lote: LoteDeEventos = { visitante: p.visitante, eventos: [{ tipo, linha: p.linha, ...extra }] };
      chamar("/eventos", { method: "POST", body: JSON.stringify(lote) }).catch(() => {});
    },
  };
}
