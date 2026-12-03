"use client";

import type { ConfigDaLoja } from "@tone/contracts";
import { useActionState } from "react";
import { Campo, CamposDaLoja, Retorno } from "@/componentes/admin/campos-da-loja.tsx";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { type EstadoAdmin, salvarConfig } from "@/lib/acoes-admin.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

/** Configuração do script e status da Loja (RF-901). Publicar = status Ativa. */
export function FormConfig({ loja, config }: { loja: string; config: ConfigDaLoja }) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(salvarConfig.bind(null, loja), {
    tipo: "inicio",
  });
  return (
    <form action={enviar} className="flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised">
      <Campo
        id="config-status"
        rotulo="Status"
        ajuda="Ativa = publicada. Pausada ou encerrada: o script e o Widget param de responder (nas páginas já abertas, em até 5 minutos)."
      >
        <select
          id="config-status"
          name="status"
          defaultValue={config.status}
          aria-describedby="config-status-ajuda"
          className={`${CAMPO} sm:max-w-xs`}
        >
          {(Object.keys(ROTULO_STATUS) as ConfigDaLoja["status"][]).map((s) => (
            <option key={s} value={s}>
              {ROTULO_STATUS[s]}
            </option>
          ))}
        </select>
      </Campo>
      <CamposDaLoja prefixo="config" valores={config} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        <Retorno estado={estado} />
      </div>
    </form>
  );
}
