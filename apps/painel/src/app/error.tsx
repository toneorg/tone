"use client";

import * as Sentry from "@sentry/nextjs";
import { CloudOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Vazio } from "@/componentes/blocos.tsx";
import { Button } from "@/componentes/ui/button.tsx";

/**
 * Erro que escapou de uma tela. Do servidor, ele já chegou ao Sentry (`onRequestError`) e vem só com
 * o `digest`; do navegador, é relatado aqui. O código que aparece acha o evento no Sentry.
 */
export function useCodigoDoErro(error: Error & { digest?: string }) {
  const [codigo, setCodigo] = useState(error.digest);
  useEffect(() => {
    if (error.digest) return;
    setCodigo(Sentry.captureException(error, { tags: { onde: "tela_de_erro" } }).slice(0, 8));
  }, [error]);
  return codigo;
}

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const codigo = useCodigoDoErro(error);
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-6">
      <h1 className="font-display text-3xl leading-tight font-medium">Não deu para carregar</h1>
      <Vazio
        icone={CloudOff}
        titulo="Esta tela do painel falhou"
        acao={<Button onClick={reset}>Tentar de novo</Button>}
      >
        Seus dados estão guardados e o time tone já foi avisado. Tente de novo em instantes; se continuar, fale com o
        time tone
        {codigo ? (
          <>
            {" "}
            e passe o código <code className="font-mono text-xs select-all">{codigo}</code>
          </>
        ) : null}
        .
      </Vazio>
    </main>
  );
}
