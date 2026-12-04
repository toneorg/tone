"use client";

import { CloudOff } from "lucide-react";
import { Vazio } from "@/componentes/blocos.tsx";
import { Button } from "@/componentes/ui/button.tsx";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-6">
      <h1 className="font-display text-3xl leading-tight font-medium">Não deu para carregar</h1>
      <Vazio
        icone={CloudOff}
        titulo="O painel não conseguiu falar com a tone agora"
        acao={<Button onClick={reset}>Tentar de novo</Button>}
      >
        Seus dados estão guardados. Tente de novo em instantes; se continuar, fale com o time tone.
      </Vazio>
    </main>
  );
}
