"use client";

import { MailCheck } from "lucide-react";
import { useActionState } from "react";
import { Campo } from "@/componentes/campo.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { type EstadoEntrar, enviarLink } from "./acoes.ts";

export function FormEntrar() {
  const [estado, enviar, enviando] = useActionState<EstadoEntrar, FormData>(enviarLink, { estado: "inicio" });

  if (estado.estado === "enviado") {
    return (
      <Alert role="status">
        <MailCheck aria-hidden="true" />
        <AlertTitle>Confira seu e-mail</AlertTitle>
        <AlertDescription>
          <p>
            Se <strong className="font-medium text-foreground">{estado.email}</strong> tem acesso ao painel, o link para
            entrar chega em instantes. Abra-o neste navegador.
          </p>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <Campo id="email" rotulo="E-mail">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="nome@suamarca.com.br"
          aria-invalid={estado.estado === "erro" || undefined}
          aria-describedby={estado.estado === "erro" ? "erro-entrar" : undefined}
        />
      </Campo>
      {estado.estado === "erro" && (
        <p id="erro-entrar" role="alert" className="text-sm text-destructive">
          {estado.mensagem}
        </p>
      )}
      <Button type="submit" disabled={enviando} className="w-full">
        {enviando ? "Enviando…" : "Receber link para entrar"}
      </Button>
    </form>
  );
}
