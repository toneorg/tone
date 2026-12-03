"use client";

import type { AparenciaDaLoja } from "@tone/contracts";
import {
  CHAVES_DE_TEXTO,
  type ChaveDeTexto,
  CONTRASTE_MINIMO,
  contraste,
  MAX_TEXTO,
  POSICOES_DO_BOTAO,
  RAIO_MAX_PX,
  TEXTOS_PADRAO,
} from "@tone/contracts/tema";
import { useActionState, useState } from "react";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { type EstadoAparencia, salvarAparencia } from "./acoes.ts";
import { campoDoTexto, FALTA_CONTRASTE } from "./campos.ts";
import { Previa, type Rascunho } from "./previa.tsx";

const ROTULO_TEXTO: Record<ChaveDeTexto, string> = {
  botao: "Botão na página de produto",
  selo: "Selo inline (antes do Tom)",
  titulo_inicio: "Título do Widget",
  lead_inicio: "Frase de abertura do Widget",
  botao_comecar: "Botão de começar",
  botao_carrinho: "Botão de adicionar ao carrinho",
};

const razao = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Aparência da Loja (RF-804, G6): edição com prévia ao vivo. */
export function FormAparencia({ loja, inicial }: { loja: string; inicial: AparenciaDaLoja }) {
  const [r, setR] = useState<Rascunho>(inicial);
  const [estado, enviar, enviando] = useActionState<EstadoAparencia, FormData>(salvarAparencia.bind(null, loja), {
    tipo: "inicio",
  });
  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setR((a) => ({ ...a, [campo]: valor }));
  const c = contraste(r.cor_primaria, r.cor_texto_primaria);
  const legivel = c >= CONTRASTE_MINIMO;

  return (
    <form
      action={enviar}
      className="grid gap-6 rounded-panel bg-surface p-5 shadow-raised sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
    >
      <div className="flex flex-col gap-6">
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 text-ui">Cores, fonte e cantos</legend>
          <div className="flex flex-wrap gap-6">
            <Cor
              rotulo="Cor do Botão"
              nome="cor_primaria"
              valor={r.cor_primaria}
              aoMudar={(v) => mudar("cor_primaria", v)}
            />
            <Cor
              rotulo="Texto do Botão"
              nome="cor_texto_primaria"
              valor={r.cor_texto_primaria}
              aoMudar={(v) => mudar("cor_texto_primaria", v)}
            />
          </div>
          <p id="contraste" className={`text-small ${legivel ? "text-graphite" : "text-alert"}`}>
            Contraste {razao.format(c)}:1. {legivel ? "Fácil de ler." : FALTA_CONTRASTE}
          </p>
          <label className="flex flex-col gap-1 text-small">
            Fonte
            <input
              name="fonte"
              value={r.fonte ?? ""}
              onChange={(e) => mudar("fonte", e.target.value)}
              maxLength={80}
              placeholder="A fonte da sua loja"
              autoComplete="off"
              className={CAMPO}
              aria-describedby="ajuda-fonte"
            />
            <span id="ajuda-fonte" className="text-caption text-graphite">
              Uma fonte que a sua loja já carrega (ex.: Host Grotesk, sans-serif). Em branco, o Botão usa a fonte da
              página.
            </span>
          </label>
          <label className="flex flex-col gap-1 text-small">
            <span>
              Cantos arredondados: <output htmlFor="raio">{r.raio_px} px</output>
            </span>
            <input
              id="raio"
              name="raio_px"
              type="range"
              min={0}
              max={RAIO_MAX_PX}
              step={1}
              value={r.raio_px}
              onChange={(e) => mudar("raio_px", Number(e.target.value))}
              className="min-h-11 accent-accent"
            />
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-ui">Posição do Botão</legend>
          {POSICOES_DO_BOTAO.map((p) => (
            <label key={p} className="flex min-h-11 items-center gap-3 text-small">
              <input
                type="radio"
                name="posicao"
                value={p}
                checked={r.posicao === p}
                onChange={() => mudar("posicao", p)}
                className="size-5 accent-accent"
              />
              {p === "depois" ? "Depois do botão de compra" : "Antes do botão de compra"}
            </label>
          ))}
          <p className="text-caption text-graphite">
            Na Shopify, se o tema tem o bloco da tone na página de produto, vale o lugar escolhido no editor de tema.
          </p>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 text-ui">Textos</legend>
          <p className="-mt-2 text-caption text-graphite">Em branco, fica o texto padrão da tone.</p>
          {CHAVES_DE_TEXTO.map((k) => (
            <label key={k} className="flex flex-col gap-1 text-small">
              {ROTULO_TEXTO[k]}
              <input
                name={campoDoTexto(k)}
                value={r.textos[k] ?? ""}
                onChange={(e) => mudar("textos", { ...r.textos, [k]: e.target.value })}
                maxLength={MAX_TEXTO[k]}
                placeholder={TEXTOS_PADRAO[k]}
                autoComplete="off"
                className={CAMPO}
              />
            </label>
          ))}
        </fieldset>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button type="submit" disabled={enviando || !legivel} className={BOTAO_PRINCIPAL}>
            {enviando ? "Salvando…" : "Salvar Aparência"}
          </button>
          <p
            role={estado.tipo === "erro" ? "alert" : "status"}
            className={`text-small ${estado.tipo === "erro" ? "text-alert" : "text-graphite"}`}
          >
            {estado.tipo === "inicio" ? "" : estado.mensagem}
          </p>
        </div>
      </div>

      <aside aria-label="Prévia" className="flex flex-col gap-2 lg:sticky lg:top-6 lg:self-start">
        <h2 className="text-ui">Prévia</h2>
        <Previa r={r} />
      </aside>
    </form>
  );
}

function Cor({
  rotulo,
  nome,
  valor,
  aoMudar,
}: {
  rotulo: string;
  nome: string;
  valor: string;
  aoMudar: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-small">
      <input
        type="color"
        name={nome}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        aria-describedby="contraste"
        className="h-11 w-14 cursor-pointer rounded-tag border border-edge bg-surface p-1"
      />
      <span className="flex flex-col">
        {rotulo}
        <span className="text-caption text-graphite tabular-nums">{valor}</span>
      </span>
    </label>
  );
}
