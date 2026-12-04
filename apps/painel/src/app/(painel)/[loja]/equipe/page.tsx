import { Users } from "lucide-react";
import type { Metadata } from "next";
import { Vazio } from "@/componentes/blocos.tsx";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { cn } from "@/lib/utils.ts";
import { BotaoRemover } from "./botao-remover.tsx";
import { FormConvite } from "./form-convite.tsx";

export const metadata: Metadata = { title: "Equipe" };

const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

/** Equipe da Loja (RF-801): quem acessa o painel, convite e remoção. */
export default async function Equipe({ params }: PageProps<"/[loja]/equipe">) {
  const { loja } = await params;
  const { membros } = await lerOuSair((await apiDaSessao()).equipe(loja));

  return (
    <PaginaDaLoja slug={loja} secao="equipe" acoes={<FormConvite loja={loja} />}>
      {membros.length === 0 ? (
        <Vazio icone={Users} titulo="Ninguém da marca na equipe ainda">
          Convide a primeira pessoa da marca. Ela recebe um link por e-mail e pode convidar o resto da equipe.
        </Vazio>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="ps-0">E-mail</TableHead>
              <TableHead className="hidden sm:table-cell">Situação</TableHead>
              <TableHead className="hidden sm:table-cell">Na equipe desde</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {membros.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="max-w-0 ps-0 sm:max-w-none">
                  <span className="block truncate font-medium">
                    {m.email}
                    {m.voce && <span className="font-normal text-muted-foreground"> (você)</span>}
                  </span>
                  {/* No celular a Situação vem embaixo do e-mail, para o e-mail caber inteiro. */}
                  <Situacao jaEntrou={m.ja_entrou} className="mt-1 sm:hidden" />
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  <Situacao jaEntrou={m.ja_entrou} />
                </TableCell>
                <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">
                  {m.ja_entrou ? data.format(new Date(m.desde)) : "—"}
                </TableCell>
                <TableCell className="text-end">
                  {!m.voce && <BotaoRemover loja={loja} conta={m.id} email={m.email} />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PaginaDaLoja>
  );
}

function Situacao({ jaEntrou, className }: { jaEntrou: boolean; className?: string }) {
  return jaEntrou ? (
    <Badge variant="outline" className={cn("border-ok/25 bg-ok/10 text-ok", className)}>
      Com acesso
    </Badge>
  ) : (
    <Badge variant="secondary" className={className}>
      Convite pendente
    </Badge>
  );
}
