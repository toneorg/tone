"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiDaSessao } from "@/lib/api.ts";
import { ErroApi } from "@/lib/cliente-api.ts";
import { corDoSwatch, type ErroDoSwatch, type LeituraDoSwatch } from "@/lib/swatch.ts";
import { conferirTom } from "./formulario.ts";

export type EstadoDoTom = { tipo: "inicio" } | { tipo: "ok"; mensagem: string } | { tipo: "erro"; mensagem: string };

const Id = z.uuid();
const GENERICA = "Não deu certo agora. Tente de novo em instantes.";
const SEM_ACESSO = "Só o time tone faz a Curadoria de cor.";

const caminhoDaLinha = (linha: string) => `/admin/curadoria/linhas/${linha}`;

/** A frase de um erro da API; 401 manda entrar de novo. */
function mensagemDaApi(e: unknown, outras: Partial<Record<string, string>> = {}): string {
  if (!(e instanceof ErroApi)) throw e;
  if (e.status === 401) redirect("/entrar");
  if (e.status === 403) return SEM_ACESSO;
  if (e.status === 404) return "Esse Tom ou essa Linha não existe mais. Recarregue a página.";
  return outras[e.codigo] ?? GENERICA;
}

/** Grava o Tom e recarrega a tela da Linha (os alertas são refeitos pela API). */
export async function salvarTom(linha: string, tom: string, _: EstadoDoTom, dados: FormData): Promise<EstadoDoTom> {
  if (!Id.safeParse(linha).success || !Id.safeParse(tom).success) return { tipo: "erro", mensagem: GENERICA };
  const conferido = conferirTom(dados);
  if (!conferido.ok) return { tipo: "erro", mensagem: conferido.erro };
  try {
    await (await apiDaSessao()).curadoria.salvarTom(tom, conferido.corpo);
  } catch (e) {
    return { tipo: "erro", mensagem: mensagemDaApi(e) };
  }
  revalidatePath(caminhoDaLinha(linha));
  return { tipo: "ok", mensagem: "Tom salvo. A próxima Recomendação já usa estes valores." };
}

/** Liga ou desliga uma Linha da Biblioteca de âncoras; devolve a frase do erro, ou `null`. */
export async function ativarLinha(linha: string, ativa: boolean): Promise<string | null> {
  if (!Id.safeParse(linha).success) return GENERICA;
  try {
    await (await apiDaSessao()).curadoria.ativarLinha(linha, ativa);
  } catch (e) {
    return mensagemDaApi(e, {
      linha_sem_cor: "Dê Cor de referência a pelo menos um Tom antes de ligar a Linha.",
    });
  }
  revalidatePath(caminhoDaLinha(linha));
  return null;
}

const ERRO_DO_SWATCH: Record<ErroDoSwatch, string> = {
  url_invalida: "Use o endereço https de uma imagem pública.",
  nao_baixou: "A imagem não baixou. Confira o endereço ou tente de novo.",
  nao_e_imagem: "O endereço não devolveu uma imagem que a tone leia (ou ela passa de 8 MB).",
  sem_cor: "Nada na imagem parece base. Tente outra imagem do Tom ou digite a cor.",
};

export type ResultadoDoSwatch = { ok: true; cor: LeituraDoSwatch } | { ok: false; mensagem: string };

/** Tira a Cor de referência da imagem. Só para o Admin tone: baixar imagem é trabalho do servidor. */
export async function tirarCorDoSwatch(url: string): Promise<ResultadoDoSwatch> {
  try {
    const { admin } = await (await apiDaSessao()).lojas();
    if (!admin) return { ok: false, mensagem: SEM_ACESSO };
  } catch (e) {
    return { ok: false, mensagem: mensagemDaApi(e) };
  }
  const r = await corDoSwatch(url);
  return typeof r === "string" ? { ok: false, mensagem: ERRO_DO_SWATCH[r] } : { ok: true, cor: r };
}
