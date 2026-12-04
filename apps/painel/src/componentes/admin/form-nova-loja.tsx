"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";
import { Campo, GrupoDeCampos } from "@/componentes/campo.tsx";
import { ErroDoFormulario } from "@/componentes/retorno.tsx";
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
import { criarLoja, type EstadoAdmin } from "@/lib/acoes-admin.ts";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
import { CamposDaLoja } from "./campos-da-loja.tsx";

/** Criação de Loja pelo Admin tone (RF-901): nasce em Onboarding e abre no Catálogo. */
export function FormNovaLoja() {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(criarLoja, ESTADO_INICIAL);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          Nova Loja
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <form action={enviar} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Nova Loja</DialogTitle>
            <DialogDescription>
              A Loja nasce em Onboarding e abre no Catálogo. Publique na Configuração depois do catálogo e da Curadoria
              de cor.
            </DialogDescription>
          </DialogHeader>
          <GrupoDeCampos titulo="Endereço do script">
            <Campo
              id="nova-slug"
              rotulo="Slug"
              ajuda="Vai na URL do script (/l/slug.js) e não muda depois. Letras minúsculas, números e hífen."
            >
              <Input
                id="nova-slug"
                name="slug"
                required
                pattern="[a-z0-9][a-z0-9\-]{1,62}"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
            </Campo>
          </GrupoDeCampos>
          <CamposDaLoja prefixo="nova" />
          <ErroDoFormulario estado={estado} />
          <DialogFooter>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Criando…" : "Criar Loja"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
