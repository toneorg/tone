// O estado que toda Server Action do painel devolve para o `useActionState`: antes de enviar, deu
// certo (com a frase do toast) ou deu errado (com a frase que fica junto do formulário).
export type EstadoDeAcao = { tipo: "inicio" } | { tipo: "ok"; mensagem: string } | { tipo: "erro"; mensagem: string };

/** O estado antes do primeiro envio, igual em todos os formulários. */
export const ESTADO_INICIAL = { tipo: "inicio" } as const satisfies EstadoDeAcao;

/** Se o estado tem uma frase para mostrar (ok ou erro); estados próprios de uma ação (ex.: `importado`) não têm. */
export const temRetorno = (e: { tipo: string }): e is Extract<EstadoDeAcao, { mensagem: string }> =>
  (e.tipo === "ok" || e.tipo === "erro") && typeof (e as { mensagem?: unknown }).mensagem === "string";
