import { Store } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Abas } from "@/componentes/abas.tsx";
import { StatusDaLoja, Vazio } from "@/componentes/blocos.tsx";
import { Pagina } from "@/componentes/casca/pagina.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { TabsContent } from "@/componentes/ui/tabs.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { abaDaUrl, caminhoDaCuradoriaDaLoja } from "@/lib/navegacao.ts";
import { LinhasDaCuradoria } from "./linhas-da-curadoria.tsx";

export const metadata: Metadata = { title: "Curadoria de cor" };

/** Entrada da Curadoria de cor (RF-903, RF-904): a Biblioteca de âncoras e as Linhas de cada Loja. */
export default async function Curadoria({ searchParams }: PageProps<"/admin/curadoria">) {
  const { aba } = await searchParams;
  const api = await apiDaSessao();
  const { admin, lojas } = await lerOuSair(api.lojas());
  if (!admin) notFound();
  const { linhas } = await lerOuSair(api.curadoria.biblioteca());

  return (
    <Pagina
      trilha={[{ nome: "Admin tone" }, { nome: "Curadoria de cor" }]}
      titulo="Curadoria de cor"
      descricao="Cor de referência, Profundidade e Subtom de cada Tom. O que você salva vale já na próxima Recomendação."
    >
      <Abas
        inicial={abaDaUrl("curadoria", aba)}
        rotulo="Partes da Curadoria de cor"
        abas={[
          { valor: "biblioteca", rotulo: "Biblioteca de âncoras" },
          { valor: "lojas", rotulo: "Linhas das Lojas" },
        ]}
      >
        <TabsContent value="biblioteca" className="flex flex-col gap-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Linhas de outras marcas que a Cliente pode citar como Âncora. Linha desligada não aparece no Widget, e uma
            nova carga da semente (<code className="font-mono text-xs">pnpm db:ancoras</code>) só reescreve os Tons das
            Linhas desligadas.
          </p>
          <LinhasDaCuradoria
            linhas={linhas}
            vazio={
              <>
                A Biblioteca está vazia. Carregue a semente com <code className="font-mono">pnpm db:ancoras</code>.
              </>
            }
          />
        </TabsContent>
        <TabsContent value="lojas" className="flex flex-col gap-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            As Linhas do catálogo de cada Loja. Escolha a Loja para ver as Linhas dela.
          </p>
          {lojas.length === 0 ? (
            <Vazio icone={Store} titulo="Nenhuma Loja ainda">
              Crie uma Loja em Lojas e importe o catálogo dela.
            </Vazio>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="ps-0">Loja</TableHead>
                  <TableHead className="text-end">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lojas.map((l) => (
                  <TableRow key={l.slug}>
                    <TableCell className="ps-0">
                      <Link
                        href={caminhoDaCuradoriaDaLoja(l.slug) as Route}
                        className="group flex flex-col font-medium"
                      >
                        <span className="underline decoration-foreground/25 underline-offset-4 group-hover:decoration-current">
                          {l.nome}
                        </span>
                        <span className="font-mono text-xs font-normal text-muted-foreground">{l.slug}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-end">
                      <StatusDaLoja status={l.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
      </Abas>
    </Pagina>
  );
}
