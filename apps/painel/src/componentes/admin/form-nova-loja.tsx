"use client";

import { useActionState } from "react";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { criarLoja, type EstadoAdmin } from "@/lib/acoes-admin.ts";
import { Campo, CamposDaLoja, Retorno } from "./campos-da-loja.tsx";

/** Criação de Loja pelo Admin tone (RF-901): nasce em Onboarding e abre no Catálogo. */
export function FormNovaLoja() {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(criarLoja, { tipo: "inicio" });
  return (
    <form action={enviar} className="flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised">
      <h2 className="font-display text-2xl">Nova Loja</h2>
      <Campo
        id="nova-slug"
        rotulo="Slug"
        ajuda="Vai na URL do script (/l/slug.js) e não muda depois. Letras minúsculas, números e hífen."
      >
        <input
          id="nova-slug"
          name="slug"
          required
          pattern="[a-z0-9][a-z0-9\-]{1,62}"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="nova-slug-ajuda"
          className={`${CAMPO} font-mono`}
        />
      </Campo>
      <CamposDaLoja prefixo="nova" />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
          {enviando ? "Criando…" : "Criar Loja"}
        </button>
        <Retorno estado={estado} inicio="A Loja nasce em Onboarding; publique na Configuração depois do catálogo." />
      </div>
    </form>
  );
}
