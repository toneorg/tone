// Como o importador pede qualquer coisa a uma loja real: um pedido por vez por host, com
// intervalo entre eles, user-agent genérico, robots.txt respeitado e nova tentativa com espera
// crescente quando a loja responde 429, 5xx ou não responde. Um 403 volta na primeira vez.
// Origem: toneorg/widget@542cd9e:server/catalog/http.ts (fila por host, retry de 5xx) e
// toneorg/extension@3169641:apps/server/src/catalog/polite.ts (robots.txt, user-agent, timeout).
import { type RegraRobots, regrasRobots, robotsPermite } from "./robots.ts";

/** Um GET (ou POST, na Admin API) como os importadores precisam. */
export type Buscar = (url: string, init?: RequestInit) => Promise<Response>;

export const AGENTE_PADRAO = "Mozilla/5.0 (compatible; tone-catalogo/0.1)";

export interface OpcoesEducado {
  fetch?: Buscar;
  agente?: string;
  /** Menor intervalo entre dois pedidos ao mesmo host. */
  intervaloMs?: number;
  /** Quantas vezes um 429, 5xx ou falha de rede é pedido de novo. */
  tentativas?: number;
  /** Espera antes da primeira nova tentativa; dobra a cada uma. Um `Retry-After` da loja vale mais. */
  esperaMs?: number;
  /** Teto de qualquer espera, inclusive a que a loja pede no `Retry-After`. */
  esperaMaximaMs?: number;
  timeoutMs?: number;
  robots?: boolean;
  dormir?: (ms: number) => Promise<void>;
  agora?: () => number;
}

const PADRAO = {
  intervaloMs: 1100,
  tentativas: 3,
  esperaMs: 2000,
  esperaMaximaMs: 60_000,
  timeoutMs: 20_000,
} as const;

/** 451 é a resposta sintética para um caminho que o robots.txt da loja não permite. */
export const STATUS_ROBOTS = 451;

const PROIBE_TUDO: RegraRobots[] = [{ permite: false, padrao: /^/, tamanho: 0 }];

const vaiDeNovo = (status: number) => status === 429 || (status >= 500 && status !== 501);

/** Segundos do `Retry-After` (só a forma numérica), em ms. */
function retryAfterMs(res: Response): number | null {
  const valor = Number(res.headers.get("retry-after"));
  return Number.isFinite(valor) && valor > 0 ? valor * 1000 : null;
}

interface Host {
  proximo: number;
  fila: Promise<unknown>;
}

/** Um `fetch` educado com as lojas. Cada chamada cria a sua fila; reutilize a mesma numa importação. */
export function fetchEducado(opcoes: OpcoesEducado = {}): Buscar {
  const fetchImpl: Buscar = opcoes.fetch ?? ((url, init) => fetch(url, init));
  const agente = opcoes.agente ?? AGENTE_PADRAO;
  const intervaloMs = opcoes.intervaloMs ?? PADRAO.intervaloMs;
  const tentativas = opcoes.tentativas ?? PADRAO.tentativas;
  const esperaMs = opcoes.esperaMs ?? PADRAO.esperaMs;
  const esperaMaximaMs = opcoes.esperaMaximaMs ?? PADRAO.esperaMaximaMs;
  const timeoutMs = opcoes.timeoutMs ?? PADRAO.timeoutMs;
  const dormir = opcoes.dormir ?? ((ms: number) => new Promise<void>((pronto) => setTimeout(pronto, ms)));
  const agora = opcoes.agora ?? Date.now;
  const hosts = new Map<string, Host>();
  const robots = new Map<string, Promise<RegraRobots[]>>();

  const comCabecalhos = (init?: RequestInit): RequestInit => {
    const headers = new Headers(init?.headers);
    if (!headers.has("user-agent")) headers.set("user-agent", agente);
    if (!headers.has("accept")) headers.set("accept", "*/*");
    return { ...init, headers, signal: init?.signal ?? AbortSignal.timeout(timeoutMs) };
  };

  const estadoDe = (host: string): Host => {
    const estado = hosts.get(host) ?? { proximo: Number.NEGATIVE_INFINITY, fila: Promise.resolve() };
    hosts.set(host, estado);
    return estado;
  };

  /** Um pedido na vez do host: espera o intervalo desde o último e marca o fim deste. */
  const naVez = (host: string, pedir: () => Promise<Response>): Promise<Response> => {
    const estado = estadoDe(host);
    const vez = estado.fila.then(async () => {
      const espera = estado.proximo - agora();
      if (espera > 0) await dormir(espera);
      try {
        return await pedir();
      } finally {
        estado.proximo = agora() + intervaloMs;
      }
    });
    estado.fila = vez.catch(() => {});
    return vez;
  };

  const comTentativas = async (url: string, init?: RequestInit): Promise<Response> => {
    const host = new URL(url).host;
    for (let tentativa = 0; ; tentativa++) {
      let res: Response | null = null;
      let erro: unknown = null;
      try {
        res = await naVez(host, () => fetchImpl(url, comCabecalhos(init)));
      } catch (e) {
        erro = e;
      }
      if (res && !vaiDeNovo(res.status)) return res;
      if (tentativa >= tentativas) {
        if (res) return res;
        throw erro;
      }
      const pedida = res ? retryAfterMs(res) : null;
      await res?.body?.cancel().catch(() => {});
      // A espera vale para o host inteiro: os outros pedidos a ele também aguardam na fila.
      const estado = estadoDe(host);
      estado.proximo = Math.max(
        estado.proximo,
        agora() + Math.min(esperaMaximaMs, pedida ?? esperaMs * 2 ** tentativa),
      );
    }
  };

  const regrasDe = (origem: string): Promise<RegraRobots[]> => {
    let pendente = robots.get(origem);
    if (!pendente) {
      // RFC 9309: robots.txt ausente (4xx) permite tudo; inalcançável (5xx, rede) proíbe tudo.
      pendente = comTentativas(`${origem}/robots.txt`)
        .then(async (res) => (res.ok ? regrasRobots(await res.text()) : res.status >= 500 ? PROIBE_TUDO : []))
        .catch(() => PROIBE_TUDO);
      robots.set(origem, pendente);
    }
    return pendente;
  };

  return async (url, init) => {
    const alvo = new URL(url);
    const ehGet = (init?.method ?? "GET").toUpperCase() === "GET";
    if (ehGet && opcoes.robots !== false) {
      if (!robotsPermite(await regrasDe(alvo.origin), alvo.pathname + alvo.search)) {
        return new Response(null, { status: STATUS_ROBOTS, statusText: "bloqueado pelo robots.txt" });
      }
    }
    return comTentativas(url, init);
  };
}
