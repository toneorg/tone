// Pequenas leituras comuns às fontes de catálogo.
import { ErroDeCatalogo } from "../tipos.ts";

export type Json = Record<string, unknown>;

export const obj = (valor: unknown): Json => (valor && typeof valor === "object" ? (valor as Json) : {});
export const lista = (valor: unknown): unknown[] => (Array.isArray(valor) ? valor : []);
export const texto = (valor: unknown): string =>
  typeof valor === "string" ? valor.trim() : typeof valor === "number" ? String(valor) : "";
export const textoOuNulo = (valor: unknown): string | null => texto(valor) || null;

/** "79.90" ou 79.9 em centavos; nulo quando não é um preço. */
export function centavos(valor: unknown): number | null {
  const n = typeof valor === "number" ? valor : Number.parseFloat(texto(valor));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Só dígitos, 8 a 14 deles (EAN-8, UPC-A, EAN-13, GTIN-14); o resto não é EAN. */
export function ean(valor: unknown): string | null {
  const digitos = texto(valor).replace(/\s/g, "");
  return /^\d{8,14}$/.test(digitos) ? digitos : null;
}

/** A origem de uma URL de loja, sem barra no fim. */
export const origemDe = (url: string): string => new URL(url).origin;

/** Lê a resposta como JSON, ou explica por que não deu. */
export async function lerJson(res: Response, contexto: string): Promise<unknown> {
  if (!res.ok) throw new ErroDeCatalogo(`${contexto}: a loja respondeu ${res.status}`, res.status);
  const corpo = await res.text();
  try {
    return JSON.parse(corpo);
  } catch (erro) {
    throw new ErroDeCatalogo(`${contexto}: a resposta não é JSON`, null, { cause: erro });
  }
}
