// Proxy do Next (antes "middleware"): renova a sessão do Supabase Auth nos cookies a cada navegação
// e manda para /entrar quem não tem sessão. A autorização de verdade é da API (Loja do usuário).
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { ambienteSupabase } from "./lib/ambiente.ts";

/** Páginas abertas sem sessão. */
const PUBLICAS = ["/entrar", "/auth/"];

export async function proxy(request: NextRequest) {
  // Link de entrada (PKCE) que voltou para a Site URL em vez de /auth/confirmar (URL de
  // redirecionamento fora da lista do projeto): o código segue para lá.
  if (request.nextUrl.searchParams.has("code") && request.nextUrl.pathname !== "/auth/confirmar") {
    const confirmar = request.nextUrl.clone();
    confirmar.pathname = "/auth/confirmar";
    return NextResponse.redirect(confirmar);
  }
  let resposta = NextResponse.next({ request });
  const { url, chave } = ambienteSupabase();
  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (novos) => {
        for (const { name, value } of novos) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options);
      },
    },
  });

  // Confere o token (pela chave pública do projeto) e o renova se venceu.
  const { data } = await supabase.auth.getClaims();
  const caminho = request.nextUrl.pathname;
  if (!data?.claims && !PUBLICAS.some((p) => caminho.startsWith(p))) {
    const entrar = request.nextUrl.clone();
    entrar.pathname = "/entrar";
    entrar.search = "";
    const redirecionar = NextResponse.redirect(entrar);
    for (const c of resposta.cookies.getAll()) redirecionar.cookies.set(c);
    return redirecionar;
  }
  return resposta;
}

export const config = {
  // Tudo menos estáticos do Next e arquivos com extensão (ícone, imagens).
  matcher: ["/((?!_next/static|_next/image|.*\\.[a-z0-9]+$).*)"],
};
