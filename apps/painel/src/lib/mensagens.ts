// Frases de erro do painel, por código da API (`CodigoErro`). As seções novas somam as suas aqui.
import type { CodigoErro } from "@tone/contracts";

export const CONFIRA_O_EMAIL = "Confira o e-mail.";
export const MUITOS_PEDIDOS = "Muitos pedidos seguidos. Espere um minuto e tente de novo.";
const GENERICA = "Não deu certo agora. Tente de novo em instantes.";

const MENSAGENS: Partial<Record<CodigoErro, string>> = {
  requisicao_invalida: CONFIRA_O_EMAIL,
  limite_de_requisicoes: MUITOS_PEDIDOS,
  ja_na_equipe: "Essa pessoa já está na equipe.",
  nao_pode_remover_a_si: "Você não pode tirar a si mesma da equipe. Peça a outra pessoa da equipe.",
  convite_indisponivel: "O convite por e-mail não está funcionando agora. Tente mais tarde ou fale com o time tone.",
  nao_encontrado: "Essa pessoa já não está na equipe.",
};

export function mensagemDoErro(codigo: CodigoErro): string {
  return MENSAGENS[codigo] ?? GENERICA;
}
