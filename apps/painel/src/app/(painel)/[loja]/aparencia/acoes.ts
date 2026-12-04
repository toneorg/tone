"use server";

import { SlugLoja } from "@tone/contracts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apiDaSessao } from "@/lib/api.ts";
import { ErroApi } from "@/lib/cliente-api.ts";
import type { EstadoDeAcao } from "@/lib/estado-de-acao.ts";
import { mensagemDoErro } from "@/lib/mensagens.ts";
import { caminhoDaSecao } from "@/lib/navegacao.ts";
import { SALVO } from "./campos.ts";
import { aparenciaDoFormulario, conferirAparencia } from "./formulario.ts";

export type EstadoAparencia = EstadoDeAcao;

export async function salvarAparencia(loja: string, _: EstadoAparencia, dados: FormData): Promise<EstadoAparencia> {
  const slug = SlugLoja.parse(loja);
  const conferida = conferirAparencia(aparenciaDoFormulario(dados));
  if (!conferida.ok) return { tipo: "erro", mensagem: conferida.erro };
  try {
    await (await apiDaSessao()).salvarAparencia(slug, conferida.corpo);
  } catch (e) {
    if (!(e instanceof ErroApi)) throw e;
    if (e.status === 401) redirect("/entrar");
    return { tipo: "erro", mensagem: mensagemDoErro(e.codigo === "requisicao_invalida" ? "erro_interno" : e.codigo) };
  }
  revalidatePath(caminhoDaSecao(slug, "aparencia"));
  return { tipo: "ok", mensagem: SALVO };
}
