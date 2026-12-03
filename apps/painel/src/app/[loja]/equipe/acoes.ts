"use server";

import { EmailDaEquipe, SlugLoja } from "@tone/contracts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiDaSessao } from "@/lib/api.ts";
import { ErroApi } from "@/lib/cliente-api.ts";

export type EstadoAcao = { tipo: "inicio" } | { tipo: "ok"; mensagem: string } | { tipo: "erro"; mensagem: string };

const MENSAGENS: Partial<Record<string, string>> = {
  ja_na_equipe: "Essa pessoa já está na equipe.",
  nao_pode_remover_a_si: "Você não pode tirar a si mesma da equipe. Peça a outra pessoa da equipe.",
  convite_indisponivel: "O convite por e-mail está desligado agora. Fale com o time tone.",
  requisicao_invalida: "Confira o e-mail.",
  nao_encontrado: "Essa pessoa já não está na equipe.",
  limite_de_requisicoes: "Muitos pedidos seguidos. Espere um minuto e tente de novo.",
};

/** Erro da API em frase para a tela; sessão vencida volta para /entrar. */
function erroEmFrase(e: unknown): EstadoAcao {
  if (!(e instanceof ErroApi)) throw e;
  if (e.status === 401) redirect("/entrar");
  return { tipo: "erro", mensagem: MENSAGENS[e.codigo] ?? "Não deu certo agora. Tente de novo em instantes." };
}

export async function convidar(loja: string, _: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const slug = SlugLoja.parse(loja);
  const email = EmailDaEquipe.safeParse(dados.get("email"));
  if (!email.success) return { tipo: "erro", mensagem: "Confira o e-mail." };
  try {
    const { convite_enviado } = await (await apiDaSessao()).convidar(slug, email.data);
    revalidatePath(`/${slug}/equipe`);
    return {
      tipo: "ok",
      mensagem: convite_enviado
        ? `Convite enviado para ${email.data}.`
        : `${email.data} já tinha conta e agora está na equipe. É só entrar com esse e-mail.`,
    };
  } catch (e) {
    return erroEmFrase(e);
  }
}

export async function remover(loja: string, conta: string, _: EstadoAcao): Promise<EstadoAcao> {
  const slug = SlugLoja.parse(loja);
  const id = z.uuid().parse(conta);
  try {
    await (await apiDaSessao()).remover(slug, id);
    revalidatePath(`/${slug}/equipe`);
    return { tipo: "ok", mensagem: "Removida da equipe." };
  } catch (e) {
    return erroEmFrase(e);
  }
}
