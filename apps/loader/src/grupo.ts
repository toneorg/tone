// Grupo do Visitante no loader (ADR 0006). A fonte única é a API (`GET visitante`): ela sorteia na
// primeira vez e depois devolve sempre o grupo gravado. O loader guarda a última resposta no
// domínio da Loja só para rotular `window.tone.grupo` e os eventos da página fora da PDP; sem ela,
// usa o sorteio local. Nenhum dos dois decide mostrar Botão ou Selo: isso exige a resposta da API
// nesta página.
import type { Grupo } from "@tone/engine";
import { sortearGrupo } from "@tone/engine/sorteio";

const CHAVE = "tone_grupo";

/** Grupo que a API devolveu antes para este Visitante nesta Loja, ou `null` quando não há. */
export function grupoGuardado(lojaId: string, visitante: string): Grupo | null {
  try {
    const [loja, vid, grupo] = (localStorage.getItem(CHAVE) ?? "").split(" ");
    if (loja === lojaId && vid === visitante && (grupo === "tone" || grupo === "controle")) return grupo;
  } catch {
    // armazenamento bloqueado
  }
  return null;
}

/** Grupo que a API devolveu antes para este Visitante nesta Loja, senão o sorteio local. */
export const grupoProvisorio = (lojaId: string, visitante: string, controlePct: number): Grupo =>
  grupoGuardado(lojaId, visitante) ?? sortearGrupo(visitante, lojaId, controlePct);

export function guardarGrupo(lojaId: string, visitante: string, grupo: Grupo): void {
  try {
    localStorage.setItem(CHAVE, `${lojaId} ${visitante} ${grupo}`);
  } catch {
    // sem armazenamento: a próxima página usa o sorteio local
  }
}

/** "Apagar meus dados" apaga o Visitante na API: o grupo guardado aqui deixa de valer. */
export function esquecerGrupo(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // nada guardado
  }
}
