// Logs estruturados: uma linha JSON por evento no stdout (o Fly guarda e mostra em `fly logs`).
// Nunca registrar corpo, query string nem cabeçalhos: podem trazer ids de Visitante ou de cliente.
// Cada requisição sai numa linha `requisicao` com `request_id`, `rota` e `ms`; o painel manda o mesmo
// `x-request-id` que registra do lado dele, para achar as duas pontas de uma falha.

export type Campos = Record<string, string | number | boolean | null | undefined>;
export type Log = {
  info(msg: string, campos?: Campos): void;
  erro(msg: string, campos?: Campos): void;
};

/** Para onde mais a linha vai (o Sentry Logs, em `main.ts`); decide sozinho o que vale mandar. */
export type Espelho = (nivel: "info" | "erro", msg: string, campos?: Campos) => void;

export function criarLog(
  escrever: (linha: string) => void = (l) => process.stdout.write(`${l}\n`),
  espelho?: Espelho,
): Log {
  const emitir = (nivel: "info" | "erro", msg: string, campos?: Campos) => {
    escrever(JSON.stringify({ em: new Date().toISOString(), nivel, msg, ...campos }));
    espelho?.(nivel, msg, campos);
  };
  return {
    info: (msg, campos) => emitir("info", msg, campos),
    erro: (msg, campos) => emitir("erro", msg, campos),
  };
}

/** Requisição acima disso conta como lenta (a Recomendação tem p95 ≤ 300 ms). */
export const MS_LENTA = 1000;

/**
 * O que vai para o Sentry Logs: erros, eventos (Aparência salva, importação, webhook…), e das linhas
 * `requisicao` só as que falharam no servidor ou demoraram. As outras ficam no `fly logs`: mandar
 * toda requisição do runtime público gastaria a cota sem dizer nada novo.
 */
export function vaiParaOSentry(nivel: "info" | "erro", msg: string, campos: Campos = {}): boolean {
  if (nivel === "erro" || msg !== "requisicao") return true;
  const status = typeof campos.status === "number" ? campos.status : 0;
  const ms = typeof campos.ms === "number" ? campos.ms : 0;
  return status >= 500 || ms >= MS_LENTA;
}
