"use server";
// Ações da ferramenta do Admin tone (#31). A API confere de novo que a sessão é de Admin tone.

import { type RespostaImportacaoDeCatalogo, SlugLoja } from "@tone/contracts";
import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { apiDaSessao } from "./api.ts";
import { ErroApi } from "./cliente-api.ts";
import type { EstadoDeAcao } from "./estado-de-acao.ts";
import {
  configDoFormulario,
  importacaoDoFormulario,
  mapeamentoDoFormulario,
  novaLojaDoFormulario,
} from "./formulario-loja.ts";
import { mensagemDoErroDoAdmin } from "./mensagens.ts";
import { caminhoDaLoja, caminhoDaSecao } from "./navegacao.ts";

export type EstadoAdmin = EstadoDeAcao;
export type EstadoImportacao = EstadoAdmin | { tipo: "importado"; resultado: RespostaImportacaoDeCatalogo };

const CONFIRA = "Confira os campos.";

/** Erro da API em frase para a tela; sessão vencida volta para /entrar. */
function erroEmFrase(e: unknown): { tipo: "erro"; mensagem: string } {
  if (!(e instanceof ErroApi)) throw e;
  if (e.status === 401) redirect("/entrar");
  return { tipo: "erro", mensagem: mensagemDoErroDoAdmin(e.codigo) };
}

export async function criarLoja(_: EstadoAdmin, dados: FormData): Promise<EstadoAdmin> {
  const corpo = novaLojaDoFormulario(dados);
  if (!corpo.success) return { tipo: "erro", mensagem: CONFIRA };
  let slug: string;
  try {
    ({ slug } = await (await apiDaSessao()).admin.criarLoja(corpo.data));
  } catch (e) {
    return erroEmFrase(e);
  }
  redirect(caminhoDaSecao(slug, "catalogo") as Route);
}

export async function salvarConfig(loja: string, _: EstadoAdmin, dados: FormData): Promise<EstadoAdmin> {
  const slug = SlugLoja.parse(loja);
  const config = configDoFormulario(dados);
  if (!config.success) return { tipo: "erro", mensagem: CONFIRA };
  try {
    await (await apiDaSessao()).admin.salvarConfig(slug, config.data);
  } catch (e) {
    return erroEmFrase(e);
  }
  revalidatePath(caminhoDaLoja(slug), "layout");
  return { tipo: "ok", mensagem: "Configuração salva. O script da Loja muda em até 5 minutos." };
}

export async function importar(loja: string, _: EstadoImportacao, dados: FormData): Promise<EstadoImportacao> {
  const slug = SlugLoja.parse(loja);
  const corpo = importacaoDoFormulario(dados);
  if (!corpo.success) return { tipo: "erro", mensagem: "Confira a URL (https://…) e as opções." };
  try {
    const resultado = await (await apiDaSessao()).admin.importar(slug, corpo.data);
    revalidatePath(caminhoDaSecao(slug, "catalogo"));
    return { tipo: "importado", resultado };
  } catch (e) {
    return erroEmFrase(e);
  }
}

export async function mapearProduto(
  loja: string,
  produto: string,
  _: EstadoAdmin,
  dados: FormData,
): Promise<EstadoAdmin> {
  const slug = SlugLoja.parse(loja);
  const id = z.uuid().parse(produto);
  const mapa = mapeamentoDoFormulario(dados);
  if (!mapa.success) return { tipo: "erro", mensagem: CONFIRA };
  try {
    await (await apiDaSessao()).admin.mapearProduto(slug, id, mapa.data);
  } catch (e) {
    return erroEmFrase(e);
  }
  revalidatePath(caminhoDaSecao(slug, "catalogo"));
  return { tipo: "ok", mensagem: "Mapeamento salvo." };
}

export async function ativarLinha(loja: string, linha: string, ativa: boolean, _: EstadoAdmin): Promise<EstadoAdmin> {
  const slug = SlugLoja.parse(loja);
  const id = z.uuid().parse(linha);
  try {
    await (await apiDaSessao()).admin.ativarLinha(slug, id, ativa);
  } catch (e) {
    return erroEmFrase(e);
  }
  revalidatePath(caminhoDaSecao(slug, "catalogo"));
  return { tipo: "ok", mensagem: ativa ? "Linha ligada." : "Linha desligada." };
}
