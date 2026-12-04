"use client";

import type { LojaDoPainel } from "@tone/contracts";
import { Check, ChevronsUpDown, LogOut, type LucideIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/componentes/ui/dropdown-menu.tsx";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/componentes/ui/sidebar.tsx";
import {
  CAMINHO_DAS_LOJAS,
  caminhoDaLoja,
  caminhoDaSecao,
  GRUPOS,
  type GrupoDaLoja,
  ITENS_DO_ADMIN,
  SECOES_DA_LOJA,
} from "@/lib/navegacao.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

type Item = { href: string; nome: string; icone: LucideIcon; ativo: boolean };

type Props = { lojas: LojaDoPainel[]; admin: boolean; email: string | null };

/** A navegação do painel: Loja aberta no topo, seções por grupo e a conta no rodapé. */
export function BarraLateral({ lojas, admin, email }: Props) {
  const caminho = usePathname();
  const { loja: slug } = useParams<{ loja?: string }>();
  const atual = lojas.find((l) => l.slug === slug) ?? null;
  const { setOpenMobile } = useSidebar();

  // No celular a barra é uma gaveta: fecha ao mudar de página.
  // biome-ignore lint/correctness/useExhaustiveDependencies: fecha a cada troca de caminho
  useEffect(() => setOpenMobile(false), [caminho, setOpenMobile]);

  const ativo = (href: string, exato = false) => caminho === href || (!exato && caminho.startsWith(`${href}/`));
  const itensDoGrupo = (grupo: GrupoDaLoja | null): Item[] =>
    atual
      ? SECOES_DA_LOJA.filter((s) => s.grupo === grupo && (admin || !s.admin)).map((s) => {
          const href = caminhoDaSecao(atual.slug, s.caminho);
          return { href, nome: s.nome, icone: s.icone, ativo: ativo(href, s.caminho === "") };
        })
      : [];

  // O grupo do Admin tone junta as Lojas, as seções só dele dentro da Loja e a Curadoria de cor.
  const { lojas: todas, curadoria } = ITENS_DO_ADMIN;
  const itens = (grupo: GrupoDaLoja): Item[] =>
    grupo !== "Admin tone"
      ? itensDoGrupo(grupo)
      : admin
        ? [
            { ...todas, ativo: caminho === CAMINHO_DAS_LOJAS },
            ...itensDoGrupo(grupo),
            { ...curadoria, ativo: ativo(curadoria.href) },
          ]
        : [];

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader>
        <TrocaDeLoja lojas={lojas} atual={atual} admin={admin} />
      </SidebarHeader>
      <SidebarContent>
        <Grupo itens={itensDoGrupo(null)} />
        {!atual && !admin && lojas.length > 0 && (
          <p className="px-4 py-2 text-sm text-muted-foreground">Escolha uma Loja.</p>
        )}
        {GRUPOS.map((g) => (
          <Grupo key={g} titulo={g} itens={itens(g)} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <Conta email={email} admin={admin} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function Grupo({ titulo, itens }: { titulo?: string; itens: Item[] }) {
  if (itens.length === 0) return null;
  return (
    <SidebarGroup>
      {titulo && <SidebarGroupLabel>{titulo}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {itens.map((i) => (
            <SidebarMenuItem key={i.href}>
              <SidebarMenuButton asChild isActive={i.ativo}>
                <Link href={i.href as Route} aria-current={i.ativo ? "page" : undefined}>
                  <i.icone aria-hidden="true" />
                  <span>{i.nome}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** A marca da Loja: a inicial num quadrado; sem Loja aberta, o "t" da tone. */
function Marca({ texto, ativa }: { texto: string; ativa: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-semibold uppercase ${
        ativa ? "bg-primary text-primary-foreground" : "bg-foreground text-background"
      }`}
    >
      {texto.slice(0, 1)}
    </span>
  );
}

function TrocaDeLoja({ lojas, atual, admin }: { lojas: LojaDoPainel[]; atual: LojaDoPainel | null; admin: boolean }) {
  const conteudo = (
    <>
      <Marca texto={atual?.nome ?? "tone"} ativa={atual !== null} />
      <span className="grid min-w-0 flex-1 text-start leading-tight">
        <span className="truncate font-medium">{atual?.nome ?? "tone"}</span>
        <span className="truncate text-xs text-muted-foreground">
          {atual ? ROTULO_STATUS[atual.status] : admin ? "Admin tone" : "Painel da Loja"}
        </span>
      </span>
    </>
  );
  const podeTrocar = admin || lojas.length > 1;

  if (!podeTrocar) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <div className="flex items-center gap-2 p-2 text-sm">{conteudo}</div>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              aria-label={atual ? `Loja aberta: ${atual.nome}. Trocar de Loja` : "Escolher uma Loja"}
              className="data-[state=open]:bg-sidebar-accent"
            >
              {conteudo}
              <ChevronsUpDown aria-hidden="true" className="ms-auto size-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-96 w-(--radix-dropdown-menu-trigger-width) min-w-60">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Trocar de Loja</DropdownMenuLabel>
            <DropdownMenuGroup>
              {lojas.map((l) => (
                <DropdownMenuItem key={l.slug} asChild>
                  <Link href={caminhoDaLoja(l.slug) as Route}>
                    <span className="min-w-0 flex-1 truncate">{l.nome}</span>
                    {l.slug === atual?.slug && <Check aria-label="aberta" className="size-4" />}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            {admin && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={CAMINHO_DAS_LOJAS}>
                    <ITENS_DO_ADMIN.lojas.icone aria-hidden="true" />
                    Todas as Lojas
                  </Link>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Conta({ email, admin }: { email: string | null; admin: boolean }) {
  const nome = email ?? "Sua conta";
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" aria-label={`Conta: ${nome}`} className="data-[state=open]:bg-sidebar-accent">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sm font-medium uppercase"
              >
                {nome.slice(0, 1)}
              </span>
              <span className="grid min-w-0 flex-1 text-start leading-tight">
                <span className="truncate text-sm">{nome}</span>
                <span className="truncate text-xs text-muted-foreground">{admin ? "Admin tone" : "Lojista"}</span>
              </span>
              <ChevronsUpDown aria-hidden="true" className="ms-auto size-4 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{nome}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {/* Sair é POST (src/app/sair/route.ts): o item envia o formulário. */}
            <form action="/sair" method="post">
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full">
                  <LogOut aria-hidden="true" />
                  Sair
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
