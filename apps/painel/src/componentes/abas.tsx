"use client";
// Abas dentro de uma página, com a aba aberta na URL (`?aba=`): um link da Visão geral pode abrir
// direto "Instalação". Troca a URL sem buscar a página de novo.
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/componentes/ui/tabs.tsx";

export function Abas<T extends string>({
  inicial,
  abas,
  rotulo,
  children,
}: {
  /** A aba aberta ao carregar (de `abaDaUrl`, em `lib/navegacao.ts`). */
  inicial: T;
  abas: { valor: T; rotulo: string }[];
  rotulo: string;
  children: ReactNode;
}) {
  const trocar = (valor: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("aba", valor);
    window.history.replaceState(null, "", url);
  };
  return (
    <Tabs defaultValue={inicial} onValueChange={trocar} className="gap-8">
      <TabsList variant="line" aria-label={rotulo} className="w-full justify-start gap-2 overflow-x-auto border-b">
        {abas.map((a) => (
          <TabsTrigger key={a.valor} value={a.valor} className="flex-none px-2.5 after:bg-primary">
            {a.rotulo}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}
