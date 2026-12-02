/** `querySelector` que não lança com seletor inválido vindo da config da Loja. */
export function consultar(seletor: string | undefined): Element | null {
  if (!seletor) return null;
  try {
    return document.querySelector(seletor);
  } catch {
    return null;
  }
}
