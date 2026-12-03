import { type NextRequest, NextResponse } from "next/server";
import { supabaseDoServidor } from "@/lib/supabase/servidor.ts";

/** Sai do painel (só POST, para um link ou pré-carregamento não derrubar a sessão). */
export async function POST(request: NextRequest) {
  const supabase = await supabaseDoServidor();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/entrar", request.url), 303);
}
