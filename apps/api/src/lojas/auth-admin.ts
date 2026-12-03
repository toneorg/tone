// Convite de equipe pelo Supabase Auth (RF-801, issue #27). O cadastro livre fica desligado
// (supabase/config.toml): a conta de quem é convidado nasce aqui, pela API de admin do Auth com a
// chave secreta do projeto, e o Supabase manda o e-mail de convite (supabase/templates/convite.html).
// Quem já tem conta (de outra Loja) recebe o link de entrada (supabase/templates/entrada.html), para
// saber que entrou na equipe. Depois, entra no painel pelo link que o próprio painel manda.

export type AuthAdmin = {
  /** Cria a conta e manda o e-mail de convite. Id da conta, ou `null` se o e-mail já tem conta. */
  convidar(email: string): Promise<string | null>;
  /** Manda o link de entrada do painel para uma conta que já existe. */
  avisar(email: string): Promise<void>;
};

export type ConfigAuthAdmin = {
  /** URL do projeto Supabase (ex.: `https://xyz.supabase.co`). */
  url: string;
  /** Chave secreta (`sb_secret_…`) ou a `service_role` legada. Nunca sai da API. */
  chave: string;
  /** URL do painel, para onde os links dos e-mails voltam. Sem ela, a Site URL do projeto. */
  urlPainel?: string;
  buscar?: typeof fetch;
};

/** Falha ou demora do Supabase Auth: a rota responde `convite_indisponivel`. */
export class ErroAuthAdmin extends Error {
  override name = "ErroAuthAdmin";
}

/** As chaves novas (`sb_…`) vão só no `apikey`; a `service_role` legada, que é JWT, também no Bearer. */
export function cabecalhosDaChave(chave: string): Record<string, string> {
  return chave.startsWith("sb_") ? { apikey: chave } : { apikey: chave, authorization: `Bearer ${chave}` };
}

export function authAdminDoSupabase(cfg: ConfigAuthAdmin): AuthAdmin {
  const base = cfg.url.replace(/\/+$/, "");
  const buscar = cfg.buscar ?? fetch;

  async function postar(caminho: string, volta: string, corpo: unknown): Promise<Response> {
    const destino = new URL(`${base}/auth/v1/${caminho}`);
    if (cfg.urlPainel) destino.searchParams.set("redirect_to", new URL(volta, cfg.urlPainel).toString());
    try {
      return await buscar(destino, {
        method: "POST",
        headers: { ...cabecalhosDaChave(cfg.chave), "content-type": "application/json" },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(5000),
      });
    } catch (e) {
      throw new ErroAuthAdmin(`Supabase Auth não respondeu (${caminho})`, { cause: e });
    }
  }

  return {
    async convidar(email) {
      // Com o modelo padrão do Supabase, a sessão volta no fragmento de /entrar, que o painel ignora
      // (a conta já fica confirmada e ela pede o link de entrada); com o modelo da tone, o link vai
      // direto a /auth/confirmar.
      const r = await postar("invite", "/entrar", { email });
      // 422 `email_exists`: a conta nasceu entre a consulta e o convite; a rota procura de novo.
      if (r.status === 422) return null;
      if (!r.ok) throw new ErroAuthAdmin(`convite recusado pelo Supabase Auth (${r.status})`);
      const { id } = (await r.json()) as { id?: unknown };
      if (typeof id !== "string") throw new ErroAuthAdmin("convite sem id de conta");
      return id;
    },

    async avisar(email) {
      const r = await postar("otp", "/auth/confirmar", { email, create_user: false });
      if (!r.ok) throw new ErroAuthAdmin(`link de entrada recusado pelo Supabase Auth (${r.status})`);
    },
  };
}
