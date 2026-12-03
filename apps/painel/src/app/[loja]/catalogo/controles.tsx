"use client";

import type { LinhaDoCatalogo, ProdutoDoCatalogo } from "@tone/contracts";
import { useActionState, useState } from "react";
import { Retorno } from "@/componentes/admin/campos-da-loja.tsx";
import { BOTAO_DISCRETO, BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { ativarLinha, type EstadoAdmin, mapearProduto } from "@/lib/acoes-admin.ts";

/** Liga ou desliga a Linha: ligada, os produtos mapeados para ela mostram o Botão. */
export function BotaoLinha({ loja, linha }: { loja: string; linha: LinhaDoCatalogo }) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin>(ativarLinha.bind(null, loja, linha.id, !linha.ativa), {
    tipo: "inicio",
  });
  return (
    <form action={enviar} className="flex flex-col items-end gap-1">
      <button
        type="submit"
        disabled={enviando}
        aria-label={`${linha.ativa ? "Desligar" : "Ligar"} a Linha ${linha.nome}`}
        className={linha.ativa ? BOTAO_DISCRETO : BOTAO_PRINCIPAL}
      >
        {enviando ? "Salvando…" : linha.ativa ? "Desligar" : "Ligar"}
      </button>
      {estado.tipo === "erro" && <Retorno estado={estado} />}
    </form>
  );
}

const nomeDoTom = (t: LinhaDoCatalogo["tons"][number]) =>
  `${t.codigo}${t.nome ? ` · ${t.nome}` : ""}${t.com_cor ? "" : " (sem cor)"}`;

/** Mapeamento de um produto (RF-902): a Linha dele e o Tom de cada Variante, salvos juntos. */
export function FormProduto({
  loja,
  produto,
  linhas,
}: {
  loja: string;
  produto: ProdutoDoCatalogo;
  linhas: LinhaDoCatalogo[];
}) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(mapearProduto.bind(null, loja, produto.id), {
    tipo: "inicio",
  });
  const [linhaId, setLinhaId] = useState(produto.linha ?? "");
  const linha = linhas.find((l) => l.id === linhaId);
  // Trocar a Linha zera a escolha das Variantes (os Tons de outra Linha não servem).
  const tomInicial = (tom: string | null) => (linhaId === (produto.linha ?? "") ? (tom ?? "") : "");
  const titulo = produto.titulo ?? produto.handle ?? produto.externo_id;
  const base = `prod-${produto.id}`;

  return (
    <form action={enviar} className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <h3 className="text-ui">
          {titulo}
          <span className="text-caption text-graphite"> · {produto.handle ?? produto.externo_id}</span>
        </h3>
        <label htmlFor={`${base}-linha`} className="sr-only">
          Linha de {titulo}
        </label>
        <select
          id={`${base}-linha`}
          name="linha"
          value={linhaId}
          onChange={(e) => setLinhaId(e.target.value)}
          className={`${CAMPO} sm:max-w-xs`}
        >
          <option value="">Sem Linha (sem Botão)</option>
          {linhas.map((l) => (
            <option key={l.id} value={l.id}>
              {l.marca} {l.nome}
            </option>
          ))}
        </select>
      </div>
      {linha && produto.variantes.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-small text-graphite">
            {produto.variantes.length} Variantes ·{" "}
            {produto.variantes.filter((v) => v.tom && linhaId === produto.linha).length} com Tom
          </summary>
          <ul className="grid gap-2 pt-2 sm:grid-cols-2">
            {produto.variantes.map((v) => (
              <li key={`${v.id}-${linhaId}`} className="flex flex-col gap-1">
                <label htmlFor={`${base}-${v.id}`} className="text-caption text-graphite">
                  {v.rotulo ?? v.sku ?? v.externo_id}
                  {v.sku && v.rotulo ? ` · ${v.sku}` : ""}
                  {v.em_estoque ? "" : " · sem estoque"}
                </label>
                <select id={`${base}-${v.id}`} name={`tom:${v.id}`} defaultValue={tomInicial(v.tom)} className={CAMPO}>
                  <option value="">Sem Tom</option>
                  {linha.tons.map((t) => (
                    <option key={t.id} value={t.id}>
                      {nomeDoTom(t)}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" disabled={enviando} className={`${BOTAO_DISCRETO} self-start border border-edge`}>
          {enviando ? "Salvando…" : "Salvar mapeamento"}
        </button>
        <Retorno estado={estado} />
      </div>
    </form>
  );
}
