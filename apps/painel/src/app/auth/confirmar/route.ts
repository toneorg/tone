// Volta do e-mail do Supabase Auth: link de entrada (PKCE, `?code=`) ou link com `token_hash` (modelos
// de e-mail de supabase/templates, convite e entrada). Cria a sessão nos cookies e abre o painel.
import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseDoServidor } from "@/lib/supabase/servidor.ts";

const TIPOS: readonly EmailOtpType[] = ["invite", "magiclink", "email", "signup"];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const tipo = params.get("type") as EmailOtpType | null;

  const supabase = await supabaseDoServidor();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && tipo && TIPOS.includes(tipo)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })).error;
  }

  const destino = request.nextUrl.clone();
  destino.search = "";
  destino.pathname = ok ? "/" : "/entrar";
  if (!ok) destino.searchParams.set("erro", "link");
  return NextResponse.redirect(destino);
}
