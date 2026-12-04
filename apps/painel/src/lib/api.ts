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
  // `getSession` lê o cookie sem conferir a assinatura: serve aqui porque o token só vai para a API,
  // que confere. Para decidir algo no próprio painel, use `getClaims()`.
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

/**
 * A Loja aberta (nome, status, papel), lida uma vez por requisição: o layout da Loja confere o
 * acesso com ela e cada página tira dela o nome para a trilha.
 */
export const lerLoja = cache(async (slug: string) => lerOuSair((await apiDaSessao()).loja(slug)));
