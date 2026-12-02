// Logs estruturados: uma linha JSON por evento no stdout (o Fly guarda e mostra em `fly logs`).
// Nunca registrar corpo, query string nem cabeçalhos: podem trazer ids de Visitante ou de cliente.

export type Campos = Record<string, string | number | boolean | null | undefined>;
export type Log = {
  info(msg: string, campos?: Campos): void;
  erro(msg: string, campos?: Campos): void;
};

export function criarLog(escrever: (linha: string) => void = (l) => process.stdout.write(`${l}\n`)): Log {
  const emitir = (nivel: "info" | "erro", msg: string, campos?: Campos) =>
    escrever(JSON.stringify({ em: new Date().toISOString(), nivel, msg, ...campos }));
  return {
    info: (msg, campos) => emitir("info", msg, campos),
    erro: (msg, campos) => emitir("erro", msg, campos),
  };
}
