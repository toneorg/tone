"use client";

import { HexDaCor, OrigemDaCor, Subtom, type TomDaCuradoria } from "@tone/contracts";
import { Pipette } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Campo, GrupoDeCampos } from "@/componentes/campo.tsx";
import { ErroDoFormulario, useRetorno } from "@/componentes/retorno.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select.tsx";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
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
  const [estado, enviar, enviando] = useActionState<EstadoDoTom, FormData>(
    salvarTom.bind(null, linha, tom.id),
    ESTADO_INICIAL,
  );
  useRetorno(estado);
  const [cor, setCor] = useState<Cor>(() => corInicial(tom));
  const [swatch, setSwatch] = useState(tom.swatch_url ?? "");
  const [leitura, setLeitura] = useState<ResultadoDoSwatch | null>(null);
  const [lendo, ler] = useTransition();
  const id = (campo: string) => `${tom.id}-${campo}`;

  return (
    <form action={enviar} className="flex flex-col gap-6 pt-6">
      <GrupoDeCampos titulo="Tom">
        <CamposDoTom tom={tom} id={id} />
      </GrupoDeCampos>
      <GrupoDeCampos titulo="Cor de referência">
        <CamposDaCor id={id} cor={cor} mudarCor={(campo, valor) => setCor((c) => ({ ...c, [campo]: valor }))} />
      </GrupoDeCampos>
      <GrupoDeCampos titulo="Imagem do swatch" descricao="A tone tira a cor da área do swatch na imagem.">
        <Campo rotulo="Endereço da imagem (https)" id={id("swatch")}>
          <Input
            id={id("swatch")}
            name="swatch_url"
            type="url"
            value={swatch}
            onChange={(e) => setSwatch(e.target.value)}
          />
        </Campo>
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={lendo || swatch === ""}
            onClick={() => ler(async () => setLeitura(await tirarCorDoSwatch(swatch)))}
          >
            <Pipette aria-hidden="true" />
            {lendo ? "Lendo a imagem…" : "Tirar a cor do swatch"}
          </Button>
        </div>
        <PreviaDoSwatch
          leitura={leitura}
          atual={swatch}
          usar={(c) => setCor({ hex: c.hex, origem: "swatch", confianca: String(c.confianca) })}
        />
      </GrupoDeCampos>
      <div className="flex flex-col gap-3 border-t pt-6">
        <ErroDoFormulario estado={estado} />
        <div>
          <Button type="submit" disabled={enviando}>
            {enviando ? "Salvando…" : "Salvar Tom"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Nome, EAN, Profundidade e Subtom: campos soltos, lidos só no envio. */
function CamposDoTom({ tom, id }: { tom: TomDaCuradoria; id: (campo: string) => string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Campo rotulo="Nome" id={id("nome")}>
        <Input id={id("nome")} name="nome" defaultValue={tom.nome ?? ""} maxLength={80} />
      </Campo>
      <Campo rotulo="EAN" id={id("ean")}>
        <Input id={id("ean")} name="ean" defaultValue={tom.ean ?? ""} inputMode="numeric" pattern="[0-9]{8,14}" />
      </Campo>
      <Campo rotulo="Profundidade (0 a 1, ordem na Linha)" id={id("profundidade")}>
        <Input id={id("profundidade")} name="profundidade" defaultValue={tom.profundidade ?? ""} inputMode="decimal" />
      </Campo>
      <Campo rotulo="Subtom" id={id("subtom")}>
        <NativeSelect id={id("subtom")} name="subtom" defaultValue={tom.subtom ?? ""}>
          <NativeSelectOption value="">Sem Subtom (vale neutro)</NativeSelectOption>
          {Subtom.options.map((s) => (
            <NativeSelectOption key={s} value={s}>
              {ROTULO_SUBTOM[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Campo>
    </div>
  );
}

/** Cor de referência: controlada, porque "Usar esta cor" a preenche. */
function CamposDaCor({
  id,
  cor,
  mudarCor,
}: {
  id: (campo: string) => string;
  cor: Cor;
  mudarCor: (campo: keyof Cor, valor: string) => void;
}) {
  const hexValido = HexDaCor.safeParse(cor.hex.toLowerCase()).success;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Campo rotulo="Hex (vazio: sem cor)" id={id("hex")} className="sm:col-span-2">
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-9 shrink-0 rounded-md border border-black/10"
            style={hexValido ? { background: cor.hex } : undefined}
          />
          <Input
            id={id("hex")}
            name="hex"
            value={cor.hex}
            onChange={(e) => mudarCor("hex", e.target.value)}
            placeholder="#c8a080"
            autoComplete="off"
            className="font-mono"
          />
        </span>
      </Campo>
      <Campo rotulo="Origem" id={id("origem")}>
        <NativeSelect
          id={id("origem")}
          name="origem"
          value={cor.origem}
          onChange={(e) => mudarCor("origem", e.target.value)}
        >
          {OrigemDaCor.options.map((o) => (
            <NativeSelectOption key={o} value={o}>
              {ROTULO_ORIGEM[o]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Campo>
      <Campo rotulo="Confiança (0 a 1)" id={id("confianca")}>
        <Input
          id={id("confianca")}
          name="confianca"
          value={cor.confianca}
          onChange={(e) => mudarCor("confianca", e.target.value)}
          inputMode="decimal"
        />
      </Campo>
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
      <p className="text-sm text-muted-foreground">
        {atual ? "Tire a cor do swatch para ver a imagem e a área amostrada." : "Este Tom não tem imagem de swatch."}
      </p>
    );
  }
  if (!leitura.ok) return <p className="text-sm text-destructive">{leitura.mensagem}</p>;
  const { cor } = leitura;
  const { area } = cor;
  return (
    <figure className="flex flex-col gap-3">
      <div className="relative self-start overflow-hidden rounded-md outline outline-1 -outline-offset-1 outline-black/10">
        {/* biome-ignore lint/performance/noImgElement: imagem externa de swatch, sem otimização do Next */}
        <img src={cor.imagem} alt="Imagem do swatch lida" className="block max-h-64 max-w-full" />
        <span
          aria-hidden="true"
          className="absolute border-2 border-primary"
          style={{
            left: `${area.x * 100}%`,
            top: `${area.y * 100}%`,
            width: `${area.largura * 100}%`,
            height: `${area.altura * 100}%`,
          }}
        />
      </div>
      <figcaption className="flex flex-col gap-2 text-sm">
        <span className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-8 rounded-md border border-black/10"
            style={{ background: cor.hex }}
          />
          <span className="font-mono text-xs tabular-nums">
            {cor.hex} · L* {formatarL(cor.lab.l)} · confiança {formatarFracao(cor.confianca)}
          </span>
        </span>
        <span className="text-xs text-muted-foreground">
          Área amostrada em destaque.{" "}
          {cor.soSwatch ? "A imagem é só o swatch." : "A imagem mostra mais que o swatch (embalagem ou modelo)."}
        </span>
        <div>
          <Button type="button" variant="secondary" size="sm" onClick={() => usar(cor)}>
            Usar esta cor
          </Button>
        </div>
      </figcaption>
    </figure>
  );
}
