// CORS por domínio da Loja (RNF-10). Adaptado de toneorg/widget@542cd9e:server/security/cors.ts:
// lá a Loja listava origens completas (com curinga de host para a demo na rede local); aqui
// `lojas.dominios` guarda hosts e só HTTPS passa.

/**
 * Se `origem` pode chamar a API em nome de uma Loja: HTTPS num host de `dominios` (sem diferenciar
 * maiúsculas, na porta padrão), ou uma das `origensTone` (a própria tone, ex.: a CDN do Widget).
 */
export function origemPermitida(origem: string, dominios: readonly string[], origensTone: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(origem);
  } catch {
    return false;
  }
  if (origensTone.includes(url.origin)) return true;
  if (url.protocol !== "https:" || url.port !== "") return false;
  return dominios.some((d) => d.toLowerCase() === url.hostname);
}

export function cabecalhosCors(origem: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origem,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Expose-Headers": "X-Request-Id",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}
