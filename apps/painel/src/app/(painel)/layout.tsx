import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { BarraLateral } from "@/componentes/casca/barra-lateral.tsx";
import { SidebarInset, SidebarProvider } from "@/componentes/ui/sidebar.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { supabaseDoServidor } from "@/lib/supabase/servidor.ts";

/**
 * A casca de todas as telas com sessão: barra lateral com a Loja aberta (e a troca de Loja), as
 * seções agrupadas, o grupo do Admin tone e a conta no rodapé. Cada página põe a própria trilha
 * (breadcrumb), o título e o que ela serve.
 */
export default async function LayoutDoPainel({ children }: { children: ReactNode }) {
  const [{ admin, lojas }, email, aberta] = await Promise.all([
    lerOuSair((await apiDaSessao()).lojas()),
    emailDaSessao(),
    cookies().then((c) => c.get("sidebar_state")?.value !== "false"),
  ]);

  return (
    <SidebarProvider defaultOpen={aberta}>
      {/* Primeira parada do Tab: pula a barra lateral e vai direto para a página. */}
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium shadow-sm focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
      >
        Pular para o conteúdo
      </a>
      <BarraLateral lojas={lojas} admin={admin} email={email} />
      <SidebarInset id="conteudo" tabIndex={-1}>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

/** O e-mail de quem entrou, só para mostrar no rodapé da barra (o token já foi conferido pelo proxy). */
async function emailDaSessao(): Promise<string | null> {
  const { data } = await (await supabaseDoServidor()).auth.getClaims();
  const email = data?.claims?.email;
  return typeof email === "string" ? email : null;
}
