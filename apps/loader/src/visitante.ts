// Id pseudônimo do Visitante, guardado no domínio da Loja (primeira parte), nunca em cookie de
// terceiro. Com o armazenamento bloqueado, vale um id só para esta página.
// Adaptado de toneorg/widget@542cd9e:loader/src/visitor.ts.

const CHAVE = "tone_vid";
/** Mesma regra de `IdVisitante` em @tone/contracts e de `visitantes.id`. */
const VALIDO = /^[A-Za-z0-9_-]{8,64}$/;

function novoId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  let id = "v";
  while (id.length < 33) id += Math.random().toString(36).slice(2);
  return id.slice(0, 33);
}

export function idDoVisitante(): string {
  try {
    const guardado = localStorage.getItem(CHAVE);
    if (guardado && VALIDO.test(guardado)) return guardado;
    const id = novoId();
    localStorage.setItem(CHAVE, id);
    return id;
  } catch {
    return novoId();
  }
}
