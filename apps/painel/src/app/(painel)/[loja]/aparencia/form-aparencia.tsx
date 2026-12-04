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
import { Campo, GrupoDeCampos } from "@/componentes/campo.tsx";
import { ErroDoFormulario, useRetorno } from "@/componentes/retorno.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Checkbox } from "@/componentes/ui/checkbox.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { Label } from "@/componentes/ui/label.tsx";
import { RadioGroup, RadioGroupItem } from "@/componentes/ui/radio-group.tsx";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";
import { cn } from "@/lib/utils.ts";
import { type EstadoAparencia, salvarAparencia } from "./acoes.ts";
import { campoDoTexto, FALTA_CONTRASTE } from "./campos.ts";
import { EscolhaDeFonte } from "./escolha-de-fonte.tsx";
import { Previa, type Rascunho } from "./previa.tsx";

const ROTULO_TEXTO: Record<ChaveDeTexto, string> = {
  botao: "Botão na página de produto",
  selo: "Selo inline (antes do Tom)",
  titulo_inicio: "Título do Widget",
  lead_inicio: "Frase de abertura do Widget",
  botao_comecar: "Botão de começar",
  botao_carrinho: "Botão de adicionar ao carrinho",
};

const ROTULO_POSICAO: Record<(typeof POSICOES_DO_BOTAO)[number], string> = {
  depois: "Depois do botão de compra",
  antes: "Antes do botão de compra",
};

const razao = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Aparência da Loja (RF-804, G6): edição com prévia ao vivo. */
export function FormAparencia({
  loja,
  inicial,
  urlApi,
}: {
  loja: string;
  inicial: AparenciaDaLoja;
  /** De onde a prévia carrega a fonte do Google (o mesmo proxy que a loja usa). */
  urlApi: string;
}) {
  const [r, setR] = useState<Rascunho>(inicial);
  const [estado, enviar, enviando] = useActionState<EstadoAparencia, FormData>(
    salvarAparencia.bind(null, loja),
    ESTADO_INICIAL,
  );
  useRetorno(estado);
  const mudar = <K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) => setR((a) => ({ ...a, [campo]: valor }));
  const c = contraste(r.cor_primaria, r.cor_texto_primaria);
  const legivel = c >= CONTRASTE_MINIMO;

  return (
    <form action={enviar} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <GrupoDeCampos titulo="Cores, fonte e cantos">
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
          <p id="contraste" className={cn("-mt-2 text-sm", legivel ? "text-muted-foreground" : "text-destructive")}>
            Contraste <span className="tabular-nums">{razao.format(c)}:1</span>.{" "}
            {legivel ? "Fácil de ler." : FALTA_CONTRASTE}
          </p>
          <EscolhaDeFonte valor={r.fonte_google ?? ""} aoMudar={(v) => mudar("fonte_google", v)} />
          <Campo
            id="fonte"
            rotulo="Fonte da loja"
            ajuda="Uma fonte que a sua loja já carrega (ex.: Host Grotesk, sans-serif). Com fonte do Google, ela fica de reserva. Com as duas em branco, o Botão usa a fonte da página."
          >
            <Input
              id="fonte"
              name="fonte"
              value={r.fonte ?? ""}
              onChange={(e) => mudar("fonte", e.target.value)}
              maxLength={80}
              placeholder="A fonte da sua loja"
              autoComplete="off"
              className="max-w-md"
            />
          </Campo>
          <div className="flex max-w-md flex-col gap-2">
            <Label htmlFor="raio">
              Cantos arredondados
              <output htmlFor="raio" className="ms-auto font-normal text-muted-foreground tabular-nums">
                {r.raio_px} px
              </output>
            </Label>
            <input
              id="raio"
              name="raio_px"
              type="range"
              min={0}
              max={RAIO_MAX_PX}
              step={1}
              value={r.raio_px}
              onChange={(e) => mudar("raio_px", Number(e.target.value))}
              className="h-9 w-full accent-primary"
            />
          </div>
        </GrupoDeCampos>

        <GrupoDeCampos
          titulo="Posição do Botão"
          descricao="Na Shopify, se o tema tem o bloco da tone na página de produto, vale o lugar escolhido no editor de tema."
        >
          <RadioGroup
            name="posicao"
            value={r.posicao}
            onValueChange={(v) => mudar("posicao", v as Rascunho["posicao"])}
            className="gap-1"
          >
            {POSICOES_DO_BOTAO.map((p) => (
              <Label key={p} htmlFor={`posicao-${p}`} className="flex min-h-9 items-center gap-3 font-normal">
                <RadioGroupItem id={`posicao-${p}`} value={p} />
                {ROTULO_POSICAO[p]}
              </Label>
            ))}
          </RadioGroup>
        </GrupoDeCampos>

        <GrupoDeCampos
          titulo="Busca da base que ela já usa"
          descricao="As cores dos tons de cada base aparecem sempre. A foto da embalagem é de outra marca: mostre só se quiser."
        >
          <Label htmlFor="fotos-das-ancoras" className="flex min-h-9 items-center gap-3 font-normal">
            <Checkbox
              id="fotos-das-ancoras"
              name="fotos_das_ancoras"
              value="sim"
              checked={r.fotos_das_ancoras}
              onCheckedChange={(v) => mudar("fotos_das_ancoras", v === true)}
            />
            Mostrar a foto das bases de outras marcas
          </Label>
        </GrupoDeCampos>

        <GrupoDeCampos titulo="Textos" descricao="Em branco, fica o texto padrão da tone, que aparece no campo.">
          <div className="grid gap-5 sm:grid-cols-2">
            {CHAVES_DE_TEXTO.map((k) => (
              <Campo key={k} id={`texto-${k}`} rotulo={ROTULO_TEXTO[k]}>
                <Input
                  id={`texto-${k}`}
                  name={campoDoTexto(k)}
                  value={r.textos[k] ?? ""}
                  onChange={(e) => mudar("textos", { ...r.textos, [k]: e.target.value })}
                  maxLength={MAX_TEXTO[k]}
                  placeholder={TEXTOS_PADRAO[k]}
                  autoComplete="off"
                />
              </Campo>
            ))}
          </div>
        </GrupoDeCampos>

        <div className="flex flex-col gap-3 border-t pt-6">
          <ErroDoFormulario estado={estado} />
          <div>
            <Button type="submit" disabled={enviando || !legivel}>
              {enviando ? "Salvando…" : "Salvar Aparência"}
            </Button>
          </div>
        </div>
      </div>

      <aside aria-label="Prévia" className="flex flex-col gap-3 lg:sticky lg:top-20 lg:self-start">
        <h2 className="text-sm font-semibold">Prévia</h2>
        <Previa r={r} urlApi={urlApi} />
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
    <label className="flex items-center gap-3 text-sm">
      <input
        type="color"
        name={nome}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        aria-describedby="contraste"
        className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
      />
      <span className="flex flex-col">
        <span className="font-medium">{rotulo}</span>
        <span className="text-xs text-muted-foreground uppercase tabular-nums">{valor}</span>
      </span>
    </label>
  );
}
