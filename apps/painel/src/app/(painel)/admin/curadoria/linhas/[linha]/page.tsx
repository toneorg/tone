import type { TomDaCuradoria } from "@tone/contracts";
import { SwatchBook } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Vazio } from "@/componentes/blocos.tsx";
import { Pagina, type Passo } from "@/componentes/casca/pagina.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { plural } from "@/lib/formatar.ts";
import { caminhoDaCuradoria, caminhoDaCuradoriaDaLoja } from "@/lib/navegacao.ts";
import { formatarFracao, formatarL, ROTULO_ALERTA, ROTULO_ORIGEM, ROTULO_SUBTOM } from "../../formulario.ts";
import { EditarTom } from "./editar-tom.tsx";
import { LigarLinha } from "./ligar-linha.tsx";

export const metadata: Metadata = { title: "Linha na Curadoria de cor" };

/**
 * A tela por Linha da Curadoria de cor (RF-903, RF-904): cada Tom com swatch, Cor de referência,
 * Profundidade, Subtom, confiança, origem e os alertas, e o editor que tira a cor do swatch.
 */
export default async function LinhaDaCuradoria({ params }: PageProps<"/admin/curadoria/linhas/[linha]">) {
  const { linha: id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { linha, tons } = await lerOuSair((await apiDaSessao()).curadoria.linha(id));
  const comAlerta = tons.filter((t) => t.alertas.length > 0).length;
  const nome = `${linha.marca} ${linha.nome}`;
  const trilha: Passo[] = [
    { nome: "Admin tone" },
    linha.loja
      ? { nome: "Curadoria de cor", href: caminhoDaCuradoria("lojas") }
      : { nome: "Curadoria de cor", href: caminhoDaCuradoria() },
    ...(linha.loja ? [{ nome: linha.loja.nome, href: caminhoDaCuradoriaDaLoja(linha.loja.slug) }] : []),
    { nome },
  ];
  const resumo = [
    linha.loja ? `Linha da Loja ${linha.loja.nome}` : "Linha da Biblioteca de âncoras",
    linha.ativa ? "ligada" : "desligada",
    plural(tons.length, "Tom", "Tons"),
    comAlerta > 0 ? `${comAlerta} para revisar` : "nada para revisar",
  ].join(" · ");

  return (
    <Pagina
      trilha={trilha}
      titulo={nome}
      descricao={
        linha.loja
          ? `${resumo}. Ligar e desligar esta Linha fica no Catálogo da Loja.`
          : `${resumo}. Ligada, a Cliente encontra esta Linha na busca de Âncora.`
      }
      acoes={!linha.loja && <LigarLinha linha={linha.id} ativa={linha.ativa} />}
    >
      {tons.length === 0 ? (
        <Vazio icone={SwatchBook} titulo="Esta Linha ainda não tem Tons">
          Os Tons chegam com a importação do catálogo (Loja) ou com a semente da Biblioteca.
        </Vazio>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="ps-0">Tom</TableHead>
              <TableHead>Cor de referência</TableHead>
              <TableHead className="hidden lg:table-cell">Profundidade</TableHead>
              <TableHead className="hidden lg:table-cell">Subtom</TableHead>
              <TableHead>Revisar</TableHead>
              <TableHead className="w-0">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {tons.map((t) => (
              <LinhaDoTom key={t.id} linha={linha.id} tom={t} biblioteca={!linha.loja} />
            ))}
          </TableBody>
        </Table>
      )}
    </Pagina>
  );
}

function LinhaDoTom({ linha, tom, biblioteca }: { linha: string; tom: TomDaCuradoria; biblioteca: boolean }) {
  const titulo = tom.nome && tom.nome !== tom.codigo ? `${tom.codigo} · ${tom.nome}` : tom.codigo;
  return (
    <TableRow className="align-top">
      <TableCell className="ps-0">
        <span className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="size-8 shrink-0 rounded-md border border-black/10"
            style={tom.cor ? { background: tom.cor.hex } : undefined}
          />
          <span className="flex min-w-0 flex-col">
            <span className="font-medium">{titulo}</span>
            {!biblioteca && (
              <span className="text-xs text-muted-foreground">{plural(tom.variantes, "Variante", "Variantes")}</span>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell>
        {tom.cor ? (
          <span className="flex flex-col">
            <span className="font-mono text-xs">
              {tom.cor.hex} · L* {formatarL(tom.cor.lab.l)}
            </span>
            <span className="text-xs text-muted-foreground">
              {ROTULO_ORIGEM[tom.cor.origem]} · confiança {formatarFracao(tom.cor.confianca)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">Sem Cor de referência</span>
        )}
      </TableCell>
      <TableCell className="hidden lg:table-cell">{formatarFracao(tom.profundidade)}</TableCell>
      <TableCell className="hidden lg:table-cell">{tom.subtom ? ROTULO_SUBTOM[tom.subtom] : "—"}</TableCell>
      <TableCell className="min-w-60 whitespace-normal">
        {tom.alertas.length === 0 ? (
          <span className="text-muted-foreground">Nada</span>
        ) : (
          <ul className="flex flex-col gap-1">
            {tom.alertas.map((a) => (
              <li key={a}>
                <Badge
                  variant="outline"
                  className="h-auto border-destructive/30 text-start whitespace-normal text-destructive"
                >
                  {ROTULO_ALERTA[a]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </TableCell>
      <TableCell className="text-end">
        <EditarTom linha={linha} tom={tom} titulo={titulo} />
      </TableCell>
    </TableRow>
  );
}
