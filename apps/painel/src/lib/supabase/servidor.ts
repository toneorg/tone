// Cliente do Supabase Auth no servidor (Server Components, Server Actions e Route Handlers), com a
// sessão nos cookies (@supabase/ssr). O painel usa o Supabase só para a sessão; dados, pela API.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { ambienteSupabase } from "../ambiente.ts";

export async function supabaseDoServidor() {
  // `cookies()` antes das variáveis: torna a página dinâmica, e o build não pré-renderiza sem elas.
  const jar = await cookies();
  const { url, chave } = ambienteSupabase();
  return createServerClient(url, chave, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (novos) => {
        try {
          for (const { name, value, options } of novos) jar.set(name, value, options);
        } catch {
          // Server Component não grava cookie; o proxy (src/proxy.ts) renova a sessão antes.
        }
      },
    },
  });
}
