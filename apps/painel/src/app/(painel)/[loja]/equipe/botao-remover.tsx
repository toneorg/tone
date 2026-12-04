"use client";

import { useActionState } from "react";
import { useRetorno } from "@/componentes/retorno.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/componentes/ui/alert-dialog.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
import { type EstadoAcao, remover } from "./acoes.ts";

/** Tirar alguém da equipe, com confirmação; o retorno sai num toast. */
export function BotaoRemover({ loja, conta, email }: { loja: string; conta: string; email: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoAcao>(remover.bind(null, loja, conta), ESTADO_INICIAL);
  useRetorno(estado, { erroEmToast: true });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={enviando} aria-label={`Remover ${email} da equipe`}>
          {enviando ? "Removendo…" : "Remover"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Tirar {email} da equipe?</AlertDialogTitle>
          <AlertDialogDescription>
            A pessoa deixa de ver esta Loja no painel. Para voltar, ela precisa de um convite novo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <form action={enviar}>
            <AlertDialogAction type="submit" variant="destructive">
              Tirar da equipe
            </AlertDialogAction>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
