"use client";
// Retorno das ações (Server Actions) na tela: sucesso vira um toast (Sonner, lido pelo leitor de
// tela), e o erro fica escrito junto do formulário que falhou, onde dá para corrigir.
import { CircleAlert } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { temRetorno } from "@/lib/estado-de-acao.ts";
import { cn } from "@/lib/utils.ts";

/** Qualquer estado de ação: os comuns (`EstadoDeAcao`) e os próprios de uma ação, como `importado`. */
type Estado = { tipo: string };

/** Mostra o toast quando a ação termina. `erroEmToast`: para ações de linha, sem lugar para o erro. */
export function useRetorno(estado: Estado, { erroEmToast = false }: { erroEmToast?: boolean } = {}) {
  useEffect(() => {
    if (!temRetorno(estado)) return;
    if (estado.tipo === "ok") toast.success(estado.mensagem);
    else if (estado.tipo === "erro" && erroEmToast) toast.error(estado.mensagem);
  }, [estado, erroEmToast]);
}

/** O erro de um formulário, junto dele; a região existe vazia antes, para o leitor de tela anunciar. */
export function ErroDoFormulario({ estado, id, className }: { estado: Estado; id?: string; className?: string }) {
  const erro = temRetorno(estado) && estado.tipo === "erro" ? estado.mensagem : undefined;
  return (
    <p id={id} role="alert" className={cn("flex items-start gap-2 text-sm text-destructive empty:hidden", className)}>
      {erro && (
        <>
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {erro}
        </>
      )}
    </p>
  );
}
