"use client";

import { useActionState } from "react";
import { BOTAO_DISCRETO } from "@/componentes/estilos.ts";
import { type EstadoAcao, remover } from "./acoes.ts";

export function BotaoRemover({ loja, conta, email }: { loja: string; conta: string; email: string }) {
  const [estado, enviar, enviando] = useActionState<EstadoAcao>(remover.bind(null, loja, conta), { tipo: "inicio" });
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (!window.confirm(`Tirar ${email} da equipe? A pessoa deixa de ver esta Loja no painel.`)) e.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      <button
        type="submit"
        disabled={enviando}
        aria-label={`Remover ${email} da equipe`}
        className={`${BOTAO_DISCRETO} hover:text-alert`}
      >
        {enviando ? "Removendo…" : "Remover"}
      </button>
      {estado.tipo === "erro" && (
        <p role="alert" className="text-caption text-alert">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
