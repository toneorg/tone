"use server";

import { EmailDaEquipe, SlugLoja } from "@tone/contracts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiDaSessao } from "@/lib/api.ts";
import { ErroApi } from "@/lib/cliente-api.ts";
import type { EstadoDeAcao } from "@/lib/estado-de-acao.ts";
import { CONFIRA_O_EMAIL, mensagemDoErro } from "@/lib/mensagens.ts";
import { caminhoDaSecao } from "@/lib/navegacao.ts";

export type EstadoAcao = EstadoDeAcao;

/** Erro da API em frase para a tela; sessão vencida volta para /entrar. */
function erroEmFrase(e: unknown): EstadoAcao {
  if (!(e instanceof ErroApi)) throw e;
  if (e.status === 401) redirect("/entrar");
  return { tipo: "erro", mensagem: mensagemDoErro(e.codigo) };
}

export async function convidar(loja: string, _: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const slug = SlugLoja.parse(loja);
  const email = EmailDaEquipe.safeParse(dados.get("email"));
  if (!email.success) return { tipo: "erro", mensagem: CONFIRA_O_EMAIL };
  try {
    await (await apiDaSessao()).convidar(slug, email.data);
    revalidatePath(caminhoDaSecao(slug, "equipe"));
    return { tipo: "ok", mensagem: `Convite enviado para ${email.data}.` };
  } catch (e) {
    return erroEmFrase(e);
  }
}

export async function remover(loja: string, conta: string, _: EstadoAcao): Promise<EstadoAcao> {
  const slug = SlugLoja.parse(loja);
  const id = z.uuid().parse(conta);
  try {
    await (await apiDaSessao()).remover(slug, id);
    revalidatePath(caminhoDaSecao(slug, "equipe"));
    return { tipo: "ok", mensagem: "Removida da equipe." };
  } catch (e) {
    return erroEmFrase(e);
  }
}
