"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/componentes/ui/button.tsx";
import { ativarLinha } from "../../acoes.ts";

/** Liga ou desliga uma Linha da Biblioteca de âncoras (ligada: aparece como Âncora no Widget). */
export function LigarLinha({ linha, ativa }: { linha: string; ativa: boolean }) {
  const [enviando, iniciar] = useTransition();
  return (
    <Button
      type="button"
      variant={ativa ? "outline" : "default"}
      disabled={enviando}
      onClick={() =>
        iniciar(async () => {
          const erro = await ativarLinha(linha, !ativa);
          if (erro) toast.error(erro);
          else toast.success(ativa ? "Linha desligada da busca de Âncora." : "Linha ligada na busca de Âncora.");
        })
      }
    >
      {enviando ? "Salvando…" : ativa ? "Desligar Linha" : "Ligar Linha"}
    </Button>
  );
}
