// Cliente do Supabase Auth no navegador. Só para guardar nos cookies a sessão que chega no link de
// convite com o modelo de e-mail padrão (tokens no fragmento da URL, ver app/entrar/sessao-do-link.tsx).
import { createBrowserClient } from "@supabase/ssr";
import { ambienteSupabase } from "../ambiente.ts";

export function supabaseDoNavegador() {
  const { url, chave } = ambienteSupabase();
  return createBrowserClient(url, chave);
}
