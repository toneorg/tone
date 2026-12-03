"use client";

import type { RespostaImportacaoDeCatalogo } from "@tone/contracts";
import { useActionState, useState } from "react";
import { Campo, Retorno } from "@/componentes/admin/campos-da-loja.tsx";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { type EstadoImportacao, importar } from "@/lib/acoes-admin.ts";

/** Importação de catálogo (RF-902): pela URL pública ou pela Admin API do app Shopify instalado. */
export function FormImportacao({ loja, comShopify }: { loja: string; comShopify: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoImportacao, FormData>(importar.bind(null, loja), {
    tipo: "inicio",
  });
  const [fonte, setFonte] = useState(comShopify ? "shopify_admin" : "url");

  return (
    <form action={enviar} className="flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised">
      <h2 className="text-ui">Importar catálogo</h2>
      <fieldset className="flex flex-col gap-2 sm:flex-row sm:gap-6">
        <legend className="sr-only">De onde ler</legend>
        {comShopify && (
          <label className="flex min-h-11 items-center gap-2 text-small">
            <input
              type="radio"
              name="fonte"
              value="shopify_admin"
              checked={fonte === "shopify_admin"}
              onChange={() => setFonte("shopify_admin")}
            />
            Admin API da Shopify (app instalado)
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 text-small">
          <input type="radio" name="fonte" value="url" checked={fonte === "url"} onChange={() => setFonte("url")} />
          URL da loja, de um produto ou do feed XML
        </label>
      </fieldset>
      {fonte === "url" && (
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Campo id="imp-url" rotulo="URL">
            <input
              id="imp-url"
              name="url"
              type="url"
              required
              placeholder="https://www.suamarca.com.br"
              className={CAMPO}
            />
          </Campo>
          <Campo id="imp-plataforma" rotulo="Plataforma">
            <select id="imp-plataforma" name="plataforma" defaultValue="" className={CAMPO}>
              <option value="">Descobrir</option>
              <option value="shopify">Shopify</option>
              <option value="vtex">VTEX</option>
              <option value="feed">Feed Google (XML)</option>
            </select>
          </Campo>
        </div>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-small">
          Filtros (quando a base não vem sozinha)
        </summary>
        <div className="grid gap-4 pt-2 sm:grid-cols-2">
          <Campo
            id="imp-titulo"
            rotulo="Título do produto contém"
            ajuda="Expressão regular. Sem ela, entra o que parece base com mais de um Tom."
          >
            <input id="imp-titulo" name="titulo" maxLength={200} className={`${CAMPO} font-mono`} />
          </Campo>
          <label className="flex min-h-11 items-center gap-2 self-end text-small">
            <input type="checkbox" name="tons_por_produto" />
            Cada Tom é um produto (todos os do título formam uma Linha)
          </label>
          <Campo id="imp-codigo" rotulo="Código do Tom no título" ajuda="Expressão; o primeiro grupo é o código.">
            <input id="imp-codigo" name="codigo" maxLength={200} className={`${CAMPO} font-mono`} />
          </Campo>
          <Campo id="imp-nome" rotulo="Nome da Linha montada">
            <input id="imp-nome" name="nome" maxLength={120} className={CAMPO} />
          </Campo>
        </div>
      </details>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
          {enviando ? "Importando…" : "Importar"}
        </button>
        {estado.tipo === "importado" ? (
          <Resultado resultado={estado.resultado} />
        ) : (
          <Retorno
            estado={estado}
            inicio={
              enviando
                ? "Lendo a loja com calma (um pedido por segundo); pode levar até um minuto."
                : "Importar de novo só acrescenta: não desfaz mapeamento nem Curadoria de cor."
            }
          />
        )}
      </div>
    </form>
  );
}

function Resultado({ resultado: r }: { resultado: RespostaImportacaoDeCatalogo }) {
  return (
    <div role="status" className="flex flex-col gap-1 text-small">
      <p>
        {r.produtos_lidos} produtos lidos. Novos: {r.linhas.novos} Linhas, {r.tons.novos} Tons, {r.produtos.novos}{" "}
        produtos, {r.variantes.novos} Variantes.
      </p>
      {r.linhas.total === 0 && <p className="text-alert">Nenhuma base encontrada. Tente os filtros.</p>}
      {[...r.avisos, ...r.ignorados.map((t) => `Ignorado: ${t}`)].map((a) => (
        <p key={a} className="text-caption text-graphite">
          {a}
        </p>
      ))}
    </div>
  );
}
