"use client";

import { useActionState } from "react";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { convidar, type EstadoAcao } from "./acoes.ts";

export function FormConvite({ loja }: { loja: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoAcao, FormData>(convidar.bind(null, loja), {
    tipo: "inicio",
  });
  return (
    <form action={enviar} className="flex flex-col gap-3 rounded-panel bg-surface p-5 shadow-raised">
      <label htmlFor="email-convite" className="text-ui">
        Convidar por e-mail
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="email-convite"
          name="email"
          type="email"
          autoComplete="off"
          required
          placeholder="nome@suamarca.com.br"
          className={`${CAMPO} flex-1`}
          aria-describedby="retorno-convite"
        />
        <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
          {enviando ? "Convidando…" : "Convidar"}
        </button>
      </div>
      <p
        id="retorno-convite"
        role={estado.tipo === "erro" ? "alert" : "status"}
        className={`text-small ${estado.tipo === "erro" ? "text-alert" : "text-graphite"}`}
      >
        {estado.tipo === "inicio"
          ? "Quem você convidar vê tudo desta Loja no painel e pode convidar outras pessoas."
          : estado.mensagem}
      </p>
    </form>
  );
}
