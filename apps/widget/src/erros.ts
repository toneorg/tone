// O que o Widget diz quando a API falha. Nunca mostra código nem detalhe interno.
import { ErroApi } from "./api.ts";

export const SEM_CONEXAO = "Confira a conexão e tente de novo. A página da loja continua funcionando normalmente.";

export interface Falha {
  mensagem: string;
  /** Vale a pena tentar de novo a mesma coisa (rede, limite, erro do servidor). */
  repetir: boolean;
}

export function falhaDa(erro: unknown): Falha {
  const codigo = erro instanceof ErroApi ? erro.codigo : "erro_interno";
  switch (codigo) {
    case "linha_nao_encontrada":
    case "loja_nao_encontrada":
    case "origem_nao_permitida":
      return { mensagem: "Esta base ainda não está disponível na tone.", repetir: false };
    case "ancora_nao_encontrada":
      return {
        mensagem: "Não conseguimos usar essa base como referência. Escolha outra ou responda as perguntas.",
        repetir: false,
      };
    case "limite_de_requisicoes":
      return { mensagem: "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.", repetir: true };
    default:
      return { mensagem: SEM_CONEXAO, repetir: true };
  }
}
