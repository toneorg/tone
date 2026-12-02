// Textos do Widget em PT-BR, a Cliente é "ela" (RNF-16). A Loja pode trocar os que estão aqui pelo
// `tema.textos` (RF-206, RF-804); chave desconhecida, vazia ou longa demais é ignorada.

export const TEXTOS_PADRAO = {
  titulo_inicio: "Descubra seu tom nesta base",
  lead_inicio: "Diga qual base você já usa e gosta, ou responda 5 perguntas rápidas. Sem foto, leva um minuto.",
  consentimento: "Pode guardar minhas respostas nesta loja para a próxima visita.",
  botao_comecar: "Começar",
  botao_carrinho: "Adicionar ao carrinho",
  /** Link da política de privacidade do Widget (texto final em #35). */
  politica_url: "https://heytone.app/privacidade",
};

export type Textos = typeof TEXTOS_PADRAO;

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
