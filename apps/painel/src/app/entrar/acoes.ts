"use server";

import { EmailDaEquipe } from "@tone/contracts";
import { headers } from "next/headers";
import { supabaseDoServidor } from "@/lib/supabase/servidor.ts";

export type EstadoEntrar =
  | { estado: "inicio" }
  | { estado: "enviado"; email: string }
  | { estado: "erro"; mensagem: string };

/**
 * Manda o link de entrada por e-mail (Supabase Auth, sem senha). Só quem já tem conta recebe: o
 * cadastro livre está desligado e a conta nasce no convite da equipe. A resposta é a mesma para
 * e-mail com e sem conta, para não revelar quem tem acesso.
 */
export async function enviarLink(_: EstadoEntrar, dados: FormData): Promise<EstadoEntrar> {
  const email = EmailDaEquipe.safeParse(dados.get("email"));
  if (!email.success) return { estado: "erro", mensagem: "Confira o e-mail." };

  const origem = (await headers()).get("origin");
  const supabase = await supabaseDoServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: false, ...(origem ? { emailRedirectTo: `${origem}/auth/confirmar` } : {}) },
  });
  // E-mail sem conta (ou convite ainda não aberto) também cai aqui: mesma resposta de sucesso.
  if (error && error.status === 429) {
    return { estado: "erro", mensagem: "Muitos pedidos seguidos. Espere um minuto e tente de novo." };
  }
  return { estado: "enviado", email: email.data };
}
