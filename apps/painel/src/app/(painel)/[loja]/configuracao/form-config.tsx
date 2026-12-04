"use client";

import type { ConfigDaLoja } from "@tone/contracts";
import { useActionState } from "react";
import { CamposDaLoja } from "@/componentes/admin/campos-da-loja.tsx";
import { Campo, GrupoDeCampos } from "@/componentes/campo.tsx";
import { ErroDoFormulario, useRetorno } from "@/componentes/retorno.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select.tsx";
import { type EstadoAdmin, salvarConfig } from "@/lib/acoes-admin.ts";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

/** Configuração do script e status da Loja (RF-901). Publicar = status Ativa. */
export function FormConfig({ loja, config }: { loja: string; config: ConfigDaLoja }) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(
    salvarConfig.bind(null, loja),
    ESTADO_INICIAL,
  );
  useRetorno(estado);
  return (
    <form action={enviar} className="flex flex-col gap-6">
      <GrupoDeCampos titulo="Publicação">
        <Campo
          id="config-status"
          rotulo="Status"
          ajuda="Ativa = publicada. Pausada ou encerrada: o script e o Widget param de responder (nas páginas já abertas, em até 5 minutos)."
          className="max-w-sm"
        >
          <NativeSelect id="config-status" name="status" defaultValue={config.status}>
            {(Object.keys(ROTULO_STATUS) as ConfigDaLoja["status"][]).map((s) => (
              <NativeSelectOption key={s} value={s}>
                {ROTULO_STATUS[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
      </GrupoDeCampos>
      <CamposDaLoja prefixo="config" valores={config} />
      <div className="flex flex-col gap-3 border-t pt-6">
        <ErroDoFormulario estado={estado} />
        <div>
          <Button type="submit" disabled={enviando}>
            {enviando ? "Salvando…" : "Salvar Configuração"}
          </Button>
        </div>
      </div>
    </form>
  );
}
