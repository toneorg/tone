"use client";

import { HexDaCor, OrigemDaCor, Subtom, type TomDaCuradoria } from "@tone/contracts";
import { type ReactNode, useActionState, useState, useTransition } from "react";
import { BOTAO_DISCRETO, BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { type EstadoDoTom, type ResultadoDoSwatch, salvarTom, tirarCorDoSwatch } from "../../acoes.ts";
import { formatarFracao, formatarL, ROTULO_ORIGEM, ROTULO_SUBTOM } from "../../formulario.ts";

type Cor = { hex: string; origem: string; confianca: string };

const corInicial = (t: TomDaCuradoria): Cor => ({
  hex: t.cor?.hex ?? "",
  origem: t.cor?.origem ?? "manual",
  confianca: t.cor ? String(t.cor.confianca) : "",
});

/** Edição de um Tom: nome, EAN, Profundidade, Subtom, Cor de referência e a cor tirada do swatch. */
export function EditorDoTom({ linha, tom }: { linha: string; tom: TomDaCuradoria }) {
  const [estado, enviar, enviando] = useActionState<EstadoDoTom, FormData>(salvarTom.bind(null, linha, tom.id), {
    tipo: "inicio",
  });
  const [cor, setCor] = useState<Cor>(() => corInicial(tom));
  const [swatch, setSwatch] = useState(tom.swatch_url ?? "");
  const [leitura, setLeitura] = useState<ResultadoDoSwatch | null>(null);
  const [lendo, ler] = useTransition();
  const id = (campo: string) => `${tom.id}-${campo}`;

  return (
    <form action={enviar} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div className="flex flex-col gap-4">
        <CamposDoTom tom={tom} id={id} />
        <CamposDaCor
          id={id}
          cor={cor}
          mudarCor={(campo, valor) => setCor((c) => ({ ...c, [campo]: valor }))}
          swatch={swatch}
          mudarSwatch={setSwatch}
          lendo={lendo}
          ler={() => ler(async () => setLeitura(await tirarCorDoSwatch(swatch)))}
        />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
            {enviando ? "Salvando…" : "Salvar Tom"}
          </button>
          <p role="status" className={`text-small ${estado.tipo === "erro" ? "text-alert" : "text-graphite"}`}>
            {estado.tipo === "inicio" ? "" : estado.mensagem}
          </p>
        </div>
      </div>
      <PreviaDoSwatch
        leitura={leitura}
        atual={swatch}
        usar={(c) => setCor({ hex: c.hex, origem: "swatch", confianca: String(c.confianca) })}
      />
    </form>
  );
}

/** Nome, EAN, Profundidade e Subtom: campos soltos, lidos só no envio. */
function CamposDoTom({ tom, id }: { tom: TomDaCuradoria; id: (campo: string) => string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Nome" id={id("nome")}>
        <input id={id("nome")} name="nome" defaultValue={tom.nome ?? ""} maxLength={80} className={CAMPO} />
      </Campo>
      <Campo rotulo="EAN" id={id("ean")}>
        <input
          id={id("ean")}
          name="ean"
          defaultValue={tom.ean ?? ""}
          inputMode="numeric"
          pattern="[0-9]{8,14}"
          className={CAMPO}
        />
      </Campo>
      <Campo rotulo="Profundidade (0 a 1, ordem na Linha)" id={id("profundidade")}>
        <input
          id={id("profundidade")}
          name="profundidade"
          defaultValue={tom.profundidade ?? ""}
          inputMode="decimal"
          className={CAMPO}
        />
      </Campo>
      <Campo rotulo="Subtom" id={id("subtom")}>
        <select id={id("subtom")} name="subtom" defaultValue={tom.subtom ?? ""} className={CAMPO}>
          <option value="">Sem Subtom (vale neutro)</option>
          {Subtom.options.map((s) => (
            <option key={s} value={s}>
              {ROTULO_SUBTOM[s]}
            </option>
          ))}
        </select>
      </Campo>
    </div>
  );
}

/** Cor de referência e imagem do swatch: controlados, porque "Usar esta cor" os preenche. */
function CamposDaCor({
  id,
  cor,
  mudarCor,
  swatch,
  mudarSwatch,
  lendo,
  ler,
}: {
  id: (campo: string) => string;
  cor: Cor;
  mudarCor: (campo: keyof Cor, valor: string) => void;
  swatch: string;
  mudarSwatch: (valor: string) => void;
  lendo: boolean;
  ler: () => void;
}) {
  const hexValido = HexDaCor.safeParse(cor.hex.toLowerCase()).success;
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-2 text-ui">Cor de referência</legend>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Hex (vazio: sem cor)" id={id("hex")}>
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-11 shrink-0 rounded-tag border border-edge"
              style={hexValido ? { background: cor.hex } : undefined}
            />
            <input
              id={id("hex")}
              name="hex"
              value={cor.hex}
              onChange={(e) => mudarCor("hex", e.target.value)}
              placeholder="#c8a080"
              autoComplete="off"
              className={`${CAMPO} min-w-0 flex-1`}
            />
          </span>
        </Campo>
        <Campo rotulo="Origem" id={id("origem")}>
          <select
            id={id("origem")}
            name="origem"
            value={cor.origem}
            onChange={(e) => mudarCor("origem", e.target.value)}
            className={CAMPO}
          >
            {OrigemDaCor.options.map((o) => (
              <option key={o} value={o}>
                {ROTULO_ORIGEM[o]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Confiança (0 a 1)" id={id("confianca")}>
          <input
            id={id("confianca")}
            name="confianca"
            value={cor.confianca}
            onChange={(e) => mudarCor("confianca", e.target.value)}
            inputMode="decimal"
            className={CAMPO}
          />
        </Campo>
      </div>
      <Campo rotulo="Imagem do swatch (https)" id={id("swatch")}>
        <input
          id={id("swatch")}
          name="swatch_url"
          type="url"
          value={swatch}
          onChange={(e) => mudarSwatch(e.target.value)}
          className={CAMPO}
        />
      </Campo>
      <button
        type="button"
        disabled={lendo || swatch === ""}
        onClick={ler}
        className={`${BOTAO_DISCRETO} self-start border border-edge rounded-input`}
      >
        {lendo ? "Lendo a imagem…" : "Tirar a cor do swatch"}
      </button>
    </fieldset>
  );
}

function Campo({ rotulo, id, children }: { rotulo: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 text-small">
      <label htmlFor={id}>{rotulo}</label>
      {children}
    </div>
  );
}

/**
 * A imagem lida com a área amostrada marcada e a cor que saiu dela; "Usar esta cor" passa hex,
 * origem swatch e a confiança para o formulário (quem grava é "Salvar Tom").
 */
function PreviaDoSwatch({
  leitura,
  atual,
  usar,
}: {
  leitura: ResultadoDoSwatch | null;
  atual: string;
  usar: (c: { hex: string; confianca: number }) => void;
}) {
  if (!leitura) {
    return (
      <p className="text-small text-graphite">
        {atual ? "Tire a cor do swatch para ver a imagem e a área amostrada." : "Este Tom não tem imagem de swatch."}
      </p>
    );
  }
  if (!leitura.ok) return <p className="text-small text-alert">{leitura.mensagem}</p>;
  const { cor } = leitura;
  const { area } = cor;
  return (
    <figure className="flex flex-col gap-3">
      <div className="relative self-start overflow-hidden rounded-tag border border-edge">
        {/* biome-ignore lint/performance/noImgElement: imagem externa de swatch, sem otimização do Next */}
        <img src={cor.imagem} alt="Imagem do swatch lida" className="block max-h-64 max-w-full" />
        <span
          aria-hidden="true"
          className="absolute border-2 border-accent"
          style={{
            left: `${area.x * 100}%`,
            top: `${area.y * 100}%`,
            width: `${area.largura * 100}%`,
            height: `${area.altura * 100}%`,
          }}
        />
      </div>
      <figcaption className="flex flex-col gap-2 text-small">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-8 rounded-tag border border-edge" style={{ background: cor.hex }} />
          <span className="tabular-nums">
            {cor.hex} · L* {formatarL(cor.lab.l)} · confiança {formatarFracao(cor.confianca)}
          </span>
        </span>
        <span className="text-caption text-graphite">
          Área amostrada em destaque.{" "}
          {cor.soSwatch ? "A imagem é só o swatch." : "A imagem mostra mais que o swatch (embalagem ou modelo)."}
        </span>
        <button type="button" onClick={() => usar(cor)} className={`${BOTAO_DISCRETO} self-start`}>
          Usar esta cor
        </button>
      </figcaption>
    </figure>
  );
}
