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

/** Frases da ferramenta do Admin tone (#31), onde `requisicao_invalida` não é sobre e-mail. */
const MENSAGENS_DO_ADMIN: Partial<Record<CodigoErro, string>> = {
  requisicao_invalida: "Confira os campos.",
  limite_de_requisicoes: MUITOS_PEDIDOS,
  nao_encontrado: "Não encontrado. Recarregue a página.",
  slug_em_uso: "Já existe uma Loja com esse slug.",
  loja_sem_produto_no_ar:
    "Para publicar, a Loja precisa de pelo menos um produto mapeado para uma Linha ligada (veja Catálogo).",
  linha_sem_cor: "Essa Linha ainda não tem nenhum Tom com Cor de referência. Faça a Curadoria de cor antes de ligar.",
  shopify_nao_instalado: "O app Shopify não está instalado nesta Loja (ou precisa ser aberto de novo pelo Lojista).",
  catalogo_indisponivel: "A loja não devolveu um catálogo que a tone lê. Confira a URL e a plataforma.",
  erro_interno: "Não deu certo agora. Se foi uma importação grande, ela pode ter passado do prazo: tente de novo.",
};

export function mensagemDoErroDoAdmin(codigo: CodigoErro): string {
  return MENSAGENS_DO_ADMIN[codigo] ?? GENERICA;
}

export function mensagemDoErro(codigo: CodigoErro): string {
  return MENSAGENS[codigo] ?? GENERICA;
}
