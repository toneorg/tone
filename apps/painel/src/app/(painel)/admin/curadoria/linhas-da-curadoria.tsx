import type { ResumoDaLinhaNaCuradoria } from "@tone/contracts";
import { Rows3 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Vazio } from "@/componentes/blocos.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { caminhoDaLinha } from "@/lib/navegacao.ts";

const inteiro = new Intl.NumberFormat("pt-BR");

/** Lista de Linhas da Curadoria de cor (Biblioteca ou Loja), cada uma levando à tela da Linha. */
export function LinhasDaCuradoria({ linhas, vazio }: { linhas: ResumoDaLinhaNaCuradoria[]; vazio: ReactNode }) {
  if (linhas.length === 0) {
    return (
      <Vazio icone={Rows3} titulo="Nenhuma Linha ainda">
        {vazio}
      </Vazio>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="ps-0">Linha</TableHead>
          <TableHead>Situação</TableHead>
          <TableHead className="text-end">Tons</TableHead>
          <TableHead className="text-end">Sem cor</TableHead>
          <TableHead className="text-end">Para revisar</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {linhas.map((l) => (
          <TableRow key={l.id}>
            <TableCell className="ps-0">
              <Link
                href={caminhoDaLinha(l.id) as Route}
                className="font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-current"
              >
                {l.marca} {l.nome}
              </Link>
            </TableCell>
            <TableCell>
              {l.ativa ? (
                <Badge variant="outline" className="border-ok/25 bg-ok/10 text-ok">
                  Ligada
                </Badge>
              ) : (
                <Badge variant="secondary">Desligada</Badge>
              )}
            </TableCell>
            <TableCell className="text-end">{inteiro.format(l.tons)}</TableCell>
            <TableCell className="text-end">
              {l.sem_cor > 0 ? inteiro.format(l.sem_cor) : <span className="text-muted-foreground">0</span>}
            </TableCell>
            <TableCell className="text-end">
              {l.com_alerta > 0 ? (
                <Badge variant="outline" className="border-destructive/30 text-destructive">
                  {inteiro.format(l.com_alerta)}
                </Badge>
              ) : (
                <span className="text-muted-foreground">Nada</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
