// Convite de equipe pelo Supabase Auth (RF-801, issue #27). O cadastro livre fica desligado
// (supabase/config.toml, `enable_signup = false`): a conta de quem é convidado nasce aqui, pela API
// de admin do Auth com a chave secreta do projeto, e o Supabase manda o e-mail de convite
// (supabase/templates/convite.html). O link do e-mail confirma a conta e abre o painel; depois ela
// entra pelo link de entrada que o painel manda por e-mail (sem senha).

/** Cria a conta e manda o e-mail de convite. Devolve o id da conta, ou `null` se o e-mail já tem conta. */
export type ConvidarNoAuth = (email: string) => Promise<string | null>;

export type ConfigAuthAdmin = {
  /** URL do projeto Supabase (ex.: `https://xyz.supabase.co`). */
  url: string;
  /** Chave secreta (`sb_secret_…`) ou a `service_role` legada. Nunca sai da API. */
  chave: string;
  /** URL do painel; o link do e-mail volta para `/entrar` dele. */
  urlPainel?: string;
  buscar?: typeof fetch;
};

export class ErroAuthAdmin extends Error {
  override name = "ErroAuthAdmin";
}

/** As chaves novas (`sb_…`) vão só no `apikey`; a `service_role` legada, que é JWT, também no Bearer. */
export function cabecalhosDaChave(chave: string): Record<string, string> {
  return chave.startsWith("sb_") ? { apikey: chave } : { apikey: chave, authorization: `Bearer ${chave}` };
}

export function convidarPeloSupabase(cfg: ConfigAuthAdmin): ConvidarNoAuth {
  const base = cfg.url.replace(/\/+$/, "");
  const buscar = cfg.buscar ?? fetch;
  return async (email) => {
    const destino = new URL(`${base}/auth/v1/invite`);
    if (cfg.urlPainel) destino.searchParams.set("redirect_to", new URL("/entrar", cfg.urlPainel).toString());
    const r = await buscar(destino, {
      method: "POST",
      headers: { ...cabecalhosDaChave(cfg.chave), "content-type": "application/json" },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(5000),
    });
    // 422 `email_exists`: a conta nasceu entre a consulta e o convite; a rota procura de novo.
    if (r.status === 422) return null;
    if (!r.ok) throw new ErroAuthAdmin(`convite recusado pelo Supabase Auth (${r.status})`);
    const { id } = (await r.json()) as { id?: unknown };
    if (typeof id !== "string") throw new ErroAuthAdmin("convite sem id de conta");
    return id;
  };
}
