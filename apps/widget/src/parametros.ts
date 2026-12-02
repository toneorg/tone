// O que o loader passa na URL do iframe: `?loja=&visitante=&linha=&cliente=` (docs/arquitetura.md,
// "Recomendação", passo 3). Mesmas regras de `SlugLoja`, `IdVisitante` e `IdCliente` em
// @tone/contracts, repetidas como regex para não levar o zod para o bundle do Widget.

export interface Parametros {
  loja: string;
  visitante: string;
  linha: string;
  cliente?: string;
}

const LOJA = /^[a-z0-9][a-z0-9-]{1,62}$/;
const VISITANTE = /^[A-Za-z0-9_-]{8,64}$/;
const CLIENTE = /^[A-Za-z0-9_:.-]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Os parâmetros válidos, ou `null` quando falta algum ou vem fora da regra (o Widget mostra erro). */
export function lerParametros(busca: string): Parametros | null {
  const q = new URLSearchParams(busca);
  const loja = q.get("loja") ?? "";
  const visitante = q.get("visitante") ?? "";
  const linha = q.get("linha") ?? "";
  const cliente = q.get("cliente") || undefined;
  if (!LOJA.test(loja) || !VISITANTE.test(visitante) || !UUID.test(linha)) return null;
  if (cliente !== undefined && !CLIENTE.test(cliente)) return null;
  return cliente ? { loja, visitante, linha, cliente } : { loja, visitante, linha };
}
