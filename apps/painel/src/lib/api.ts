// A API vista pela sessão de quem está no painel. Sem sessão, vai para /entrar; a API confere o
// token e decide a Loja (401 sessão vencida → /entrar; 403/404 → página não encontrada, para não
// dizer se a Loja de outro existe).
import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { urlApi } from "./ambiente.ts";
import { type ClienteApi, criarClienteApi, ErroApi } from "./cliente-api.ts";
import { supabaseDoServidor } from "./supabase/servidor.ts";

export async function apiDaSessao(): Promise<ClienteApi> {
  const supabase = await supabaseDoServidor();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) redirect("/entrar");
  return criarClienteApi({ urlApi: urlApi(), token });
}

/** Para leituras de página: 401 manda entrar de novo; 403 e 404 viram "não encontrada". */
export async function lerOuSair<T>(leitura: Promise<T>): Promise<T> {
  try {
    return await leitura;
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) redirect("/entrar");
    if (e instanceof ErroApi && (e.status === 403 || e.status === 404)) notFound();
    throw e;
  }
}

/** Lojas da sessão, uma chamada por requisição (layout e página dividem). */
export const lojasDaSessao = cache(async () => lerOuSair((await apiDaSessao()).lojas()));
