// O alto de cada página: barra com o botão do menu e a trilha (onde você está), o título (o único
// texto em Crimson Pro do painel), a frase do que a página serve e as ações dela.
import type { Route } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/componentes/ui/breadcrumb.tsx";
import { Separator } from "@/componentes/ui/separator.tsx";
import { SidebarTrigger } from "@/componentes/ui/sidebar.tsx";
import { lerLoja } from "@/lib/api.ts";
import { caminhoDaSecao, type SecaoDaLoja, secaoDaLoja } from "@/lib/navegacao.ts";
import { cn } from "@/lib/utils.ts";

export type Passo = { nome: string; href?: string };

type Props = {
  /** Do mais geral ao mais específico; o último é a página aberta. */
  trilha: Passo[];
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
  children: ReactNode;
  /** Formulários longos ficam numa coluna mais estreita. */
  estreita?: boolean;
};

export function Pagina({ trilha, titulo, descricao, acoes, children, estreita }: Props) {
  return (
    <>
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-6">
        <SidebarTrigger className="-ms-1.5 size-9" />
        <Separator orientation="vertical" className="me-1 data-[orientation=vertical]:h-4" />
        <Trilha passos={trilha} />
      </header>
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-10 px-4 pt-8 pb-16 md:px-8",
          estreita ? "max-w-4xl" : "max-w-6xl",
        )}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="font-display text-3xl leading-tight font-medium text-balance md:text-4xl">{titulo}</h1>
            {descricao && <p className="max-w-2xl text-sm text-pretty text-muted-foreground">{descricao}</p>}
          </div>
          {acoes && <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div>}
        </div>
        {children}
      </div>
    </>
  );
}

function Trilha({ passos }: { passos: Passo[] }) {
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {passos.map((p, i) => {
          const ultimo = i === passos.length - 1;
          // No celular, só o primeiro passo (a Loja: onde você está) e o último (a página); os do meio,
          // como o grupo da barra lateral, somem com o separador antes deles.
          const doMeio = i > 0 && i < passos.length - 1;
          const escondeNoCelular = doMeio ? "hidden md:inline-flex" : "";
          const separadorSomeNoCelular = escondeNoCelular;
          return (
            <Fragment key={p.href ?? p.nome}>
              {i > 0 && <BreadcrumbSeparator className={separadorSomeNoCelular} />}
              <BreadcrumbItem className={cn("min-w-0", escondeNoCelular)}>
                {ultimo ? (
                  <BreadcrumbPage className="truncate">{p.nome}</BreadcrumbPage>
                ) : !p.href ? (
                  <span className="truncate">{p.nome}</span>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={p.href as Route} className="truncate">
                      {p.nome}
                    </Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** Página de uma seção da Loja: a trilha "Loja › grupo › seção", o título e a frase vêm de `navegacao.ts`. */
export async function PaginaDaLoja({
  slug,
  secao: caminho,
  acoes,
  children,
  estreita,
}: {
  slug: string;
  secao: SecaoDaLoja["caminho"];
  acoes?: ReactNode;
  children: ReactNode;
  estreita?: boolean;
}) {
  const { loja } = await lerLoja(slug);
  const secao = secaoDaLoja(caminho);
  const trilha: Passo[] = [{ nome: loja.nome, href: caminhoDaSecao(slug, "") }];
  if (secao.grupo) trilha.push({ nome: secao.grupo });
  trilha.push({ nome: secao.nome });
  return (
    <Pagina trilha={trilha} titulo={secao.nome} descricao={secao.descricao} acoes={acoes} estreita={estreita}>
      {children}
    </Pagina>
  );
}
