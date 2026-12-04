"use client";

import { UserPlus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { Campo, idDaAjuda } from "@/componentes/campo.tsx";
import { ErroDoFormulario, useRetorno } from "@/componentes/retorno.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/componentes/ui/dialog.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
import { convidar, type EstadoAcao } from "./acoes.ts";

/** "Convidar pessoa": abre o formulário num diálogo; com o convite enviado, fecha e mostra o aviso. */
export function FormConvite({ loja }: { loja: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, enviar, enviando] = useActionState<EstadoAcao, FormData>(convidar.bind(null, loja), ESTADO_INICIAL);
  useRetorno(estado);
  useEffect(() => {
    if (estado.tipo === "ok") setAberto(false);
  }, [estado]);

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden="true" />
          Convidar pessoa
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form action={enviar} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Convidar para a equipe</DialogTitle>
            <DialogDescription>
              Quem você convidar recebe um link por e-mail, vê tudo desta Loja no painel e pode convidar outras pessoas.
            </DialogDescription>
          </DialogHeader>
          <Campo id="email-convite" rotulo="E-mail">
            <Input
              id="email-convite"
              name="email"
              type="email"
              autoComplete="off"
              required
              placeholder="nome@suamarca.com.br"
              aria-describedby={idDaAjuda("email-convite")}
            />
          </Campo>
          <ErroDoFormulario id={idDaAjuda("email-convite")} estado={estado} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Enviando convite…" : "Enviar convite"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
