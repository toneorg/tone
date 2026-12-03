// Textos do Widget em PT-BR, a Cliente é "ela" (RNF-16). A Loja pode trocar os que estão aqui pelo
// `tema.textos` (RF-206, RF-804); chave desconhecida, vazia ou longa demais é ignorada.
import { TEXTOS_PADRAO as DA_LOJA } from "@tone/contracts/tema";

// Os que o painel deixa a Loja trocar vêm de `@tone/contracts/tema`, os mesmos da prévia da Aparência.
export const TEXTOS_PADRAO = {
  titulo_inicio: DA_LOJA.titulo_inicio,
  lead_inicio: DA_LOJA.lead_inicio,
  consentimento: "Pode guardar minhas respostas nesta loja para a próxima visita.",
  botao_comecar: DA_LOJA.botao_comecar,
  botao_carrinho: DA_LOJA.botao_carrinho,
  /** Link da política de privacidade do Widget (texto final em #35). */
  politica_url: "https://heytone.app/privacidade",
};

export type Textos = Record<keyof typeof TEXTOS_PADRAO, string>;

const MAX = 240;

export function lerTextos(daLoja: Partial<Record<string, string>> | null | undefined): Textos {
  const saida: Textos = { ...TEXTOS_PADRAO };
  if (!daLoja) return saida;
  for (const chave of Object.keys(TEXTOS_PADRAO) as (keyof Textos)[]) {
    const v = daLoja[chave];
    if (typeof v !== "string") continue;
    const limpo = v.trim();
    if (!limpo || limpo.length > MAX) continue;
    if (chave === "politica_url" && !/^https:\/\/[^\s"'<>]+$/.test(limpo)) continue;
    saida[chave] = limpo;
  }
  return saida;
}
