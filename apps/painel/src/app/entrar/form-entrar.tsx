"use client";

import { useActionState } from "react";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { type EstadoEntrar, enviarLink } from "./acoes.ts";

export function FormEntrar() {
  const [estado, enviar, enviando] = useActionState<EstadoEntrar, FormData>(enviarLink, { estado: "inicio" });

  if (estado.estado === "enviado") {
    return (
      <p role="status" className="rounded-panel bg-surface p-5 text-small shadow-raised">
        Se <strong>{estado.email}</strong> tem acesso ao painel, o link para entrar chega em instantes. Abra-o neste
        navegador.
      </p>
    );
  }

  return (
    <form action={enviar} className="flex flex-col gap-3">
      <label htmlFor="email" className="text-ui">
        E-mail
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        className={CAMPO}
        aria-describedby={estado.estado === "erro" ? "erro-entrar" : undefined}
      />
      {estado.estado === "erro" && (
        <p id="erro-entrar" role="alert" className="text-small text-alert">
          {estado.mensagem}
        </p>
      )}
      <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
        {enviando ? "Enviando…" : "Receber link para entrar"}
      </button>
    </form>
  );
}
