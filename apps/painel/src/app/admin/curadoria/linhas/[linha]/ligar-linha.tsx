"use client";

import { useState, useTransition } from "react";
import { BOTAO_PRINCIPAL } from "@/componentes/estilos.ts";
import { ativarLinha } from "../../acoes.ts";

/** Liga ou desliga uma Linha da Biblioteca de âncoras (ligada: aparece como Âncora no Widget). */
export function LigarLinha({ linha, ativa }: { linha: string; ativa: boolean }) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-2 rounded-panel bg-surface p-5 shadow-raised">
      <p className="max-w-prose text-small">
        {ativa
          ? "Ligada: a Cliente encontra esta Linha na busca de Âncora."
          : "Desligada: a Cliente ainda não encontra esta Linha na busca de Âncora. Ligue depois de revisar os Tons."}
      </p>
      <button
        type="button"
        disabled={enviando}
        onClick={() =>
          iniciar(async () => {
            setErro(await ativarLinha(linha, !ativa));
          })
        }
        className={`${BOTAO_PRINCIPAL} self-start`}
      >
        {ativa ? "Desligar Linha" : "Ligar Linha"}
      </button>
      <p role="status" className="text-small text-alert">
        {erro}
      </p>
    </div>
  );
}
