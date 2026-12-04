// Blocos das páginas do painel: seção com título, faixa de indicadores, número escondido pela regra
// dos 20 Clientes (RF-805), estado vazio e a lista de passos do Onboarding. Sem cartões: as seções se
// separam por espaço e por réguas finas.
import { MINIMO_POR_CELULA, type StatusLoja } from "@tone/contracts";
import { Check, Info, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/componentes/ui/empty.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/componentes/ui/tooltip.tsx";
import { AMOSTRA_PEQUENA } from "@/lib/amostra.ts";
import type { PassoDoOnboarding } from "@/lib/onboarding.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";
import { cn } from "@/lib/utils.ts";

/** Um bloco da página: título (h2), a frase do que ele mostra e, à direita, as ações dele. */
export function Secao({
  titulo,
  descricao,
  acoes,
  children,
  className,
}: {
  titulo: string;
  descricao?: ReactNode;
  acoes?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={titulo} className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-base font-semibold">{titulo}</h2>
          {descricao && <p className="max-w-2xl text-sm text-pretty text-muted-foreground">{descricao}</p>}
        </div>
        {acoes && <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div>}
      </div>
      {children}
    </section>
  );
}

const COR_DO_STATUS: Record<StatusLoja, string> = {
  ativa: "border-ok/25 bg-ok/10 text-ok",
  onboarding: "border-transparent bg-secondary text-secondary-foreground",
  pausada: "border-border text-muted-foreground",
  encerrada: "border-border text-muted-foreground",
};

/** O status da Loja como etiqueta: verde só para Ativa (no ar). */
export function StatusDaLoja({ status }: { status: StatusLoja }) {
  return (
    <Badge variant="outline" className={COR_DO_STATUS[status]}>
      {ROTULO_STATUS[status]}
    </Badge>
  );
}

/** O "—" de uma célula com menos de 20 Clientes; a explicação fica no aviso do bloco e no tooltip. */
export function Escondido() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="cursor-help text-muted-foreground">
          <span aria-hidden="true">—</span>
          <span className="sr-only">{AMOSTRA_PEQUENA}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>Menos de {MINIMO_POR_CELULA} Clientes: o número fica escondido.</TooltipContent>
    </Tooltip>
  );
}

/** Um número já formatado; "amostra pequena" (os formatadores devolvem isso para `null`) vira "—". */
export function Valor({ texto }: { texto: string }) {
  return texto === AMOSTRA_PEQUENA ? <Escondido /> : texto;
}

/** A regra das 20 Clientes numa frase, igual em toda tela que mostra "—". */
export const FRASE_DA_AMOSTRA = `Para proteger quem compra, a tone só mostra números de grupos com pelo menos ${MINIMO_POR_CELULA} Clientes.`;

/**
 * O aviso único, por página, de que "—" é amostra pequena. Mostre só quando houver um "—".
 * `compacto`: uma linha sob o bloco, para resumos (a Visão geral) em que o aviso grande pesaria.
 */
export function AvisoDeAmostra({ children, compacto }: { children?: ReactNode; compacto?: boolean }) {
  if (compacto) return <p className="text-sm text-muted-foreground">“—” é amostra pequena. {FRASE_DA_AMOSTRA}</p>;
  return (
    <Alert>
      <Info aria-hidden="true" />
      <AlertTitle>Alguns números aparecem como “—”</AlertTitle>
      <AlertDescription>
        {children ?? `${FRASE_DA_AMOSTRA} Eles aparecem sozinhos quando o grupo crescer.`}
      </AlertDescription>
    </Alert>
  );
}

export type Indicador = { rotulo: string; valor: string; detalhe?: ReactNode };

/** Faixa de números lado a lado, sem moldura: rótulo em cima, número grande, detalhe embaixo. */
export function Indicadores({ itens, colunas = 3 }: { itens: Indicador[]; colunas?: 2 | 3 | 4 }) {
  const grade = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[colunas];
  return (
    <dl className={cn("grid grid-cols-2 gap-x-8 gap-y-6 border-y py-5", grade)}>
      {itens.map((i) => (
        <div key={i.rotulo} className="flex min-w-0 flex-col gap-1">
          <dt className="text-sm text-pretty text-muted-foreground">{i.rotulo}</dt>
          <dd className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
            <Valor texto={i.valor} />
          </dd>
          {i.detalhe && <dd className="text-xs text-muted-foreground">{i.detalhe}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Estado vazio: o que é este lugar e o que fazer para ele se encher. */
export function Vazio({
  icone: Icone,
  titulo,
  children,
  acao,
}: {
  icone: LucideIcon;
  titulo: string;
  children: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <Empty className="border border-dashed py-10 md:py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icone aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{titulo}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {acao && <EmptyContent>{acao}</EmptyContent>}
    </Empty>
  );
}

/**
 * Passos até o Botão estar no ar, com o próximo em destaque e o caminho para fazê-lo. `compacto`: só
 * os títulos, em linhas mais baixas (a prévia da tela de entrar).
 */
export function Passos({
  passos,
  rotulo,
  compacto,
}: {
  passos: PassoDoOnboarding[];
  rotulo: string;
  compacto?: boolean;
}) {
  const proximo = passos.findIndex((p) => !p.feito);
  const feitos = passos.filter((p) => p.feito).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div
          role="progressbar"
          aria-label={rotulo}
          aria-valuemin={0}
          aria-valuemax={passos.length}
          aria-valuenow={feitos}
          aria-valuetext={`${feitos} de ${passos.length} passos feitos`}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-ok" style={{ width: `${(feitos / passos.length) * 100}%` }} />
        </div>
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
          {feitos} de {passos.length} feitos
        </span>
      </div>
      <ol className="flex flex-col divide-y border-y">
        {passos.map((p, i) => {
          const eProximo = i === proximo;
          return (
            <li
              key={p.titulo}
              className={cn("flex flex-wrap items-start gap-x-3 gap-y-2", compacto ? "py-2.5" : "py-3.5")}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                  p.feito && "border-transparent bg-ok text-white",
                  eProximo && "border-primary text-marca",
                  !p.feito && !eProximo && "text-muted-foreground",
                )}
              >
                {p.feito ? <Check className="size-3.5 stroke-[2.5]" /> : i + 1}
              </span>
              {/* No celular o texto ocupa a linha toda e a ação desce para baixo dele. */}
              <div className="flex min-w-0 flex-1 basis-[calc(100%-2.25rem)] flex-col gap-0.5 sm:basis-0">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="sr-only">{p.feito ? "Feito:" : "Falta:"}</span>
                  {p.titulo}
                  {eProximo && <Badge variant="outline">Próximo passo</Badge>}
                </span>
                {!compacto && <span className="text-sm text-muted-foreground">{p.detalhe}</span>}
              </div>
              {!p.feito && p.acao && (
                <Button asChild size="sm" variant={eProximo ? "default" : "ghost"} className="ms-9 shrink-0 sm:ms-0">
                  <Link href={p.acao.href as Route}>{p.acao.rotulo}</Link>
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
