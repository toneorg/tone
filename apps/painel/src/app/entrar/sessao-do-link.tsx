"use client";

import { useEffect, useState } from "react";
import { supabaseDoNavegador } from "@/lib/supabase/navegador.ts";

/**
 * O convite da equipe (API, `/auth/v1/invite`) volta para /entrar. Com os modelos de e-mail de
 * supabase/templates, o link já passa por /auth/confirmar; com o modelo padrão do Supabase, a sessão
 * chega no fragmento (`#access_token=…&refresh_token=…`), que o servidor não vê: aqui ela vai para
 * os cookies e o painel abre. Link vencido chega como `#error_code=…`.
 */
export function SessaoDoLink() {
  const [vencido, setVencido] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (params.has("error_code")) {
      history.replaceState(null, "", window.location.pathname);
      setVencido(true);
      return;
    }
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    if (!access_token || !refresh_token) return;
    history.replaceState(null, "", window.location.pathname);
    supabaseDoNavegador()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error }) => (error ? setVencido(true) : window.location.replace("/")));
  }, []);

  if (!vencido) return null;
  return (
    <p role="alert" className="text-small text-alert">
      Esse link venceu ou já foi usado. Peça outro abaixo.
    </p>
  );
}
