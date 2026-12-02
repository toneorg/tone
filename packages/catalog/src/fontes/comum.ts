// Pequenas leituras comuns às fontes de catálogo.
import type { Buscar } from "../http/educado.ts";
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

/**
 * Preço escrito por gente ("1.299,90 BRL", "1,299.90", "89.90 BRL", "89,90") em centavos: o último
 * ponto ou vírgula seguido de 1 ou 2 dígitos no fim é a casa decimal; os outros separam milhares.
 */
export function centavosDeTexto(bruto: string): number | null {
  const limpo = bruto.replace(/[^\d.,]/g, "");
  const decimal = /[.,](\d{1,2})$/.exec(limpo);
  const inteiro = (decimal ? limpo.slice(0, decimal.index) : limpo).replace(/[.,]/g, "");
  if (!inteiro && !decimal) return null;
  return centavos(`${inteiro || "0"}.${decimal?.[1] ?? "0"}`);
}

/** Só dígitos, 8 a 14 deles (EAN-8, UPC-A, EAN-13, GTIN-14); o resto não é EAN. */
export function ean(valor: unknown): string | null {
  const digitos = texto(valor).replace(/\s/g, "");
  return /^\d{8,14}$/.test(digitos) ? digitos : null;
}

/** A origem de uma URL de loja, sem barra no fim. */
export const origemDe = (url: string): string => new URL(url).origin;

/** O corpo de uma resposta de sucesso, ou um ErroDeCatalogo com o status. */
export async function lerTexto(res: Response, contexto: string): Promise<string> {
  if (!res.ok) throw new ErroDeCatalogo(`${contexto}: a loja respondeu ${res.status}`, res.status);
  return res.text();
}

/** Lê a resposta como JSON, ou explica por que não deu. */
export async function lerJson(res: Response, contexto: string): Promise<unknown> {
  const corpo = await lerTexto(res, contexto);
  try {
    return JSON.parse(corpo);
  } catch (erro) {
    throw new ErroDeCatalogo(`${contexto}: a resposta não é JSON`, null, { cause: erro });
  }
}

/** GET que espera JSON. */
export const buscarJson = async (buscar: Buscar, url: string, contexto: string): Promise<unknown> =>
  lerJson(await buscar(url, { headers: { accept: "application/json" } }), contexto);
