// O que o Widget diz quando a API falha. Nunca mostra código nem detalhe interno.
import { ErroApi } from "./api.ts";

export const SEM_CONEXAO = "Confira a conexão e tente de novo. A página da loja continua funcionando normalmente.";

export const INDISPONIVEL = "Esta base ainda não está disponível na tone.";

export interface Falha {
  mensagem: string;
  /** `repetir`: tentar a mesma coisa (rede, limite, servidor); `escolher_outra`: outra Âncora; `null`: só fechar. */
  acao: "repetir" | "escolher_outra" | null;
}

export function falhaDa(erro: unknown): Falha {
  const codigo = erro instanceof ErroApi ? erro.codigo : "erro_interno";
  switch (codigo) {
    case "linha_nao_encontrada":
    case "loja_nao_encontrada":
    case "origem_nao_permitida":
      return { mensagem: INDISPONIVEL, acao: null };
    case "ancora_nao_encontrada":
      return {
        mensagem: "Essa base não pode ser usada como referência agora. Escolha outra ou responda às perguntas.",
        acao: "escolher_outra",
      };
    case "limite_de_requisicoes":
      return { mensagem: "Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.", acao: "repetir" };
    default:
      return { mensagem: SEM_CONEXAO, acao: "repetir" };
  }
}
