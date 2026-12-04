// Telas de "Tons e âncoras" (RF-803) a partir das respostas da API, sem buscar nada: a página busca,
// e os testes renderizam com dados de fixture. A única cor da tela é a do swatch do Tom (Cor de
// referência do produto); nada fala de pele.
import {
  type ClientesNaCelula,
  DIAS_TONS_E_ANCORAS,
  type LinhaNosTons,
  type RespostaAncorasDoPainel,
  type RespostaTonsDoPainel,
  type TomDoPainel,
} from "@tone/contracts";
import { MessageSquareQuote, PackageCheck, SwatchBook } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { AvisoDeAmostra, Indicadores, Secao, Valor, Vazio } from "@/componentes/blocos.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { larguraDaBarra, maiorDe, nomeDoTom, textoClientes, textoFracao, textoPeriodo } from "./formato.ts";

/** Bolinha com a cor do swatch do Tom; sem cor curada, só o contorno. */
function Swatch({ hex }: { hex: TomDoPainel["hex"] }) {
  return (
    <span
      aria-hidden="true"
      className="size-4 shrink-0 rounded-full border border-black/10"
      style={hex ? { backgroundColor: hex } : undefined}
    />
  );
}

/** Número de Clientes com a barra frente ao maior da lista; sem número, "—". */
function Participacao({ clientes, maior }: { clientes: ClientesNaCelula; maior: number }) {
  const largura = larguraDaBarra(clientes, maior);
  return (
    <span className="flex items-center justify-end gap-3">
      <span aria-hidden="true" className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
        {largura > 0 && <span className="block h-full rounded-full bg-primary" style={{ width: `${largura}%` }} />}
      </span>
      <span className="min-w-20 text-end tabular-nums">
        <Valor texto={textoClientes(clientes)} />
      </span>
    </span>
  );
}

function TabelaDeTons({ linhas }: { linhas: LinhaNosTons[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="ps-0">Tom</TableHead>
          <TableHead className="text-end">Clientes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.map((linha) => {
          const maior = maiorDe(linha.tons);
          return (
            <Fragment key={linha.id}>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead scope="colgroup" colSpan={2} className="h-9 ps-0">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 ps-2">
                    <span className="font-semibold text-foreground">{linha.nome}</span>
                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                      <Valor texto={textoClientes(linha.clientes)} /> · Sem tom{" "}
                      <Valor texto={textoFracao(linha.fracao_sem_tom)} />
                    </span>
                  </span>
                </TableHead>
              </TableRow>
              {linha.tons.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={2} className="ps-0 text-muted-foreground">
                    Só Sem tom nesta Linha no período.
                  </TableCell>
                </TableRow>
              ) : (
                linha.tons.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="ps-0">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Swatch hex={t.hex} />
                        <span className="truncate">{nomeDoTom(t)}</span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Participacao clientes={t.clientes} maior={maior} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

function Rupturas({ rupturas }: { rupturas: RespostaTonsDoPainel["rupturas"] }) {
  if (rupturas.length === 0) {
    return (
      <Vazio icone={PackageCheck} titulo="Nenhuma ruptura no período">
        Nenhum Tom recomendado ficou sem estoque. Se um faltar, ele aparece aqui com quantas Clientes o receberam.
      </Vazio>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="ps-0">Tom</TableHead>
          <TableHead>Linha</TableHead>
          <TableHead className="text-end">Recomendado sem estoque para</TableHead>
          <TableHead className="text-end">Estoque agora</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rupturas.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="ps-0">
              <span className="flex items-center gap-2.5">
                <Swatch hex={r.hex} />
                {nomeDoTom(r)}
              </span>
            </TableCell>
            <TableCell>{r.linha}</TableCell>
            <TableCell className="text-end tabular-nums">
              <Valor texto={textoClientes(r.clientes)} />
            </TableCell>
            <TableCell className="text-end">
              {r.em_estoque_agora ? (
                <Badge variant="secondary">Voltou ao estoque</Badge>
              ) : (
                <Badge variant="outline" className="border-destructive/30 text-destructive">
                  Ainda sem estoque
                </Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Citadas({
  titulo,
  itens,
}: {
  titulo: string;
  itens: { chave: string; rotulo: string; clientes: ClientesNaCelula }[];
}) {
  const maior = maiorDe(itens);
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="ps-0">{titulo}</TableHead>
          <TableHead className="text-end">Clientes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {itens.map((i) => (
          <TableRow key={i.chave}>
            <TableCell className="max-w-0 truncate ps-0">{i.rotulo}</TableCell>
            <TableCell className="w-40">
              <Participacao clientes={i.clientes} maior={maior} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Ancoras({ ancoras }: { ancoras: RespostaAncorasDoPainel }) {
  // Toda Linha citada tem marca: sem marca citada, não há Linha.
  if (ancoras.marcas.length === 0) {
    return (
      <Vazio icone={MessageSquareQuote} titulo="Nenhuma Âncora citada ainda">
        Nenhuma Cliente citou uma base que já usa no período. As que fizeram o Quiz não entram aqui.
      </Vazio>
    );
  }
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Citadas
        titulo="Marca"
        itens={ancoras.marcas.map((m) => ({ chave: m.nome, rotulo: m.nome, clientes: m.clientes }))}
      />
      <Citadas
        titulo="Linha"
        itens={ancoras.linhas.map((l) => ({
          chave: `${l.marca}/${l.nome}`,
          rotulo: `${l.marca} ${l.nome}`,
          clientes: l.clientes,
        }))}
      />
    </div>
  );
}

/** Algum número caiu na regra dos 20 Clientes? O aviso aparece uma vez, no alto da página. */
function temNumeroEscondido(tons: RespostaTonsDoPainel, ancoras: RespostaAncorasDoPainel): boolean {
  const celulas: ClientesNaCelula[] = [
    tons.clientes,
    ancoras.clientes,
    ...tons.linhas.flatMap((l) => [l.clientes, ...l.tons.map((t) => t.clientes)]),
    ...tons.rupturas.map((r) => r.clientes),
    ...ancoras.marcas.map((m) => m.clientes),
    ...ancoras.linhas.map((l) => l.clientes),
  ];
  return celulas.includes(null) || tons.fracao_sem_tom === null;
}

/** O conteúdo da página: resumo, Tons por Linha, rupturas e Âncoras. */
export function TonsEAncoras({
  tons,
  ancoras,
}: {
  tons: RespostaTonsDoPainel;
  ancoras: RespostaAncorasDoPainel;
}): ReactNode {
  return (
    <>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Últimos {DIAS_TONS_E_ANCORAS} dias, de {textoPeriodo(tons.periodo)}. Cada Cliente conta uma vez.
        </p>
        <Indicadores
          itens={[
            { rotulo: "Clientes com Recomendação", valor: textoClientes(tons.clientes) },
            { rotulo: "Receberam Sem tom", valor: textoFracao(tons.fracao_sem_tom) },
            { rotulo: "Citaram uma base que já usam", valor: textoClientes(ancoras.clientes) },
          ]}
        />
        {temNumeroEscondido(tons, ancoras) && <AvisoDeAmostra />}
      </div>

      <Secao titulo="Tons mais recomendados" descricao="Por Linha, o Tom que a tone indicou como principal.">
        {tons.linhas.length === 0 ? (
          <Vazio icone={SwatchBook} titulo="Ainda não há Recomendações no período">
            Os Tons aparecem aqui quando as Clientes usarem a tone nas páginas de produto.
          </Vazio>
        ) : (
          <TabelaDeTons linhas={tons.linhas} />
        )}
      </Secao>

      <Secao
        titulo="Rupturas"
        descricao="Tons que a tone recomendou enquanto estavam sem estoque. A tone mostra o Tom com o aviso, sem trocar por outro."
      >
        <Rupturas rupturas={tons.rupturas} />
      </Secao>

      <Secao titulo="Âncoras" descricao="As bases que as Clientes disseram já usar e gostar, por marca e por Linha.">
        <Ancoras ancoras={ancoras} />
      </Secao>
    </>
  );
}
