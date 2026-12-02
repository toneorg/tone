// Ajuda dos testes: fixtures do disco e um `fetch` falso que nunca vai à rede.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Buscar } from "../src/http/educado.ts";

export const caminhoFixture = (nome: string): string => fileURLToPath(new URL(`./fixtures/${nome}`, import.meta.url));
export const fixture = (nome: string): string => readFileSync(caminhoFixture(nome), "utf8");
export const fixtureJson = (nome: string): unknown => JSON.parse(fixture(nome));

export interface Chamada {
  url: string;
  init?: RequestInit;
}

/**
 * Um `fetch` que responde pela função dada e anota cada chamada. Uma URL que a função não
 * conhece (devolve undefined) é 404.
 */
export function fetchFalso(responder: (url: string, init?: RequestInit) => Response | undefined): {
  buscar: Buscar;
  chamadas: Chamada[];
} {
  const chamadas: Chamada[] = [];
  const buscar: Buscar = async (url, init) => {
    chamadas.push({ url, init });
    return responder(url, init) ?? new Response("não encontrado", { status: 404 });
  };
  return { buscar, chamadas };
}

export const json = (corpo: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json", ...headers } });
