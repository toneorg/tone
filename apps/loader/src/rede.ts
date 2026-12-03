// Leituras da API com prazo: qualquer erro, status fora de 2xx ou prazo vencido vira `null`, e a
// tone some da página (RNF-03). Usadas pela PDP (Botão e Selo) e pelo cartão da Pergunta de acerto.

/** Prazo da API para algo da tone aparecer; passou, a tone some desta página (RNF-03). */
export const PRAZO_MS = 2000;

/** GET JSON; qualquer erro, status ou prazo vencido vira `null`. */
export async function buscar<T>(url: string, sinal: AbortSignal): Promise<T | null> {
  try {
    const r = await fetch(url, { signal: sinal, credentials: "omit" });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Roda as buscas com um prazo só, `PRAZO_MS`, para todas. */
export async function comPrazo<T>(fn: (sinal: AbortSignal) => Promise<T>): Promise<T> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), PRAZO_MS);
  try {
    return await fn(controle.signal);
  } finally {
    clearTimeout(timer);
  }
}
