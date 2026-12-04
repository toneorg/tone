// A API vista pela sessão de quem está no painel. Sem sessão, vai para /entrar; a API confere o
// token e decide a Loja (401 sessão vencida → /entrar; 403/404 → página não encontrada, para não
// dizer se a Loja de outro existe).
import "server-only";
import * as Sentry from "@sentry/nextjs";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { urlApi } from "./ambiente.ts";
import { type ClienteApi, criarClienteApi, ErroApi, type RegistroDeChamada } from "./cliente-api.ts";
import { log } from "./log.ts";
import { supabaseDoServidor } from "./supabase/servidor.ts";

/** Chamada à API acima disso entra no log como lenta (o prazo é 8 s). */
const MS_LENTA = 2000;

/** Falha do sistema, não da pessoa: a API caiu, demorou, deu 5xx ou mudou o contrato sem o painel. */
export const ehFalhaDoSistema = (r: RegistroDeChamada) =>
  r.motivo === "rede" || r.motivo === "prazo" || r.motivo === "contrato" || (r.motivo === "api" && r.status >= 500);

/**
 * Cada chamada do painel à API. Falha do sistema: log de erro e Sentry, com o request_id da linha da
 * API (uma vez só: se a página deixar o erro subir, o `onRequestError` vê que ele já foi). 4xx
 * esperado (sessão vencida, sem acesso) e chamada lenta: log de info.
 */
export function registrarChamada(r: RegistroDeChamada, erro?: ErroApi) {
  if (r.motivo === undefined) {
    if (r.ms >= MS_LENTA) log.info("api_lenta", r);
    return;
  }
  if (!ehFalhaDoSistema(r)) {
    log.info("api_recusou", r);
    return;
  }
  log.erro("api_falhou", r);
  Sentry.captureException(erro, {
    tags: {
      api_rota: `${r.metodo} ${r.rota}`,
      api_status: r.status,
      api_motivo: r.motivo,
      api_codigo: r.codigo,
      loja: r.loja,
      request_id: r.request_id,
    },
    extra: { campos_invalidos: r.campos_invalidos },
    fingerprint: ["api", r.metodo, r.rota, r.motivo, String(r.status)],
  });
}

export async function apiDaSessao(): Promise<ClienteApi> {
  const supabase = await supabaseDoServidor();
  // `getSession` lê o cookie sem conferir a assinatura: serve aqui porque o token só vai para a API,
  // que confere. Para decidir algo no próprio painel, use `getClaims()`.
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) redirect("/entrar");
  return criarClienteApi({ urlApi: urlApi(), token, registrar: registrarChamada });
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
