import {
  DIAS_PADRAO_RESULTADOS,
  MAX_DIAS_RESULTADOS,
  MINIMO_POR_CELULA,
  PeriodoResultados,
  type RespostaResultados,
  resolverPeriodo,
} from "@tone/contracts";
import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { AvisoDeAmostra, Indicadores, Secao, Valor } from "@/componentes/blocos.tsx";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import {
  conclusaoDoUplift,
  formatarFracao,
  formatarInteiro,
  formatarMoeda,
  formatarMoedaComSinal,
  formatarPontos,
  funilTemEscondido,
  indicadoresDoFunil,
} from "./formatar.ts";
import { SeletorDePeriodo } from "./seletor-de-periodo.tsx";

export const metadata: Metadata = { title: "Resultados" };

const umValor = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
const hojeEmSaoPaulo = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/** Resultados da Loja (RF-802, RF-805): Uplift contra o Grupo de controle, funil e Acerto de tom. */
export default async function Resultados({ params, searchParams }: PageProps<"/[loja]/resultados">) {
  const { loja } = await params;
  const busca = await searchParams;
  // A mesma regra da API: período fora dela não vai para a API, e a tela diz por quê.
  const pedido = PeriodoResultados.safeParse({ de: umValor(busca.de), ate: umValor(busca.ate) });
  const periodo = pedido.success ? resolverPeriodo(pedido.data) : null;
  const r = await lerOuSair((await apiDaSessao()).resultados(loja, periodo ?? {}));
  const escondido = temNumeroEscondido(r);

  return (
    <PaginaDaLoja
      slug={loja}
      secao="resultados"
      acoes={<SeletorDePeriodo de={r.periodo.de} ate={r.periodo.ate} hoje={hojeEmSaoPaulo()} />}
    >
      {!periodo && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Esse período não vale</AlertTitle>
          <AlertDescription>
            Escolha até {MAX_DIAS_RESULTADOS} dias, com o início antes do fim. Mostrando os últimos{" "}
            {DIAS_PADRAO_RESULTADOS} dias.
          </AlertDescription>
        </Alert>
      )}
      {escondido && <AvisoDeAmostra />}
      <Comparacao r={r} />
      <Funil r={r} />
      <Secao
        titulo="Acerto de tom"
        descricao="A fração dos itens de Pedidos atribuídos em que o Tom ficou certo, pela Pergunta de acerto e pelas Devoluções por tom."
      >
        <Indicadores
          colunas={2}
          itens={[
            { rotulo: "Acerto de tom", valor: formatarFracao(r.acerto_de_tom.fracao) },
            { rotulo: "Itens avaliados", valor: formatarInteiro(r.acerto_de_tom.avaliados) },
          ]}
        />
      </Secao>
    </PaginaDaLoja>
  );
}

/** Algum número da página caiu na regra dos 20 Clientes? Então o aviso aparece uma vez, no alto. */
function temNumeroEscondido(r: RespostaResultados): boolean {
  const grupo = (g: RespostaResultados["tone"]) => g.visitantes === null || g.conversao === null;
  return funilTemEscondido(r.funil) || grupo(r.tone) || grupo(r.controle) || r.acerto_de_tom.fracao === null;
}

function Comparacao({ r }: { r: RespostaResultados }) {
  const { uplift, moeda } = r;
  return (
    <Secao
      titulo="tone vs Grupo de controle"
      descricao="Visitantes que chegaram a uma página de base. O Grupo de controle é sorteado e não vê a tone; a diferença entre os dois é o Uplift."
    >
      <Table className="min-w-[36rem]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="ps-0">
              <span className="sr-only">Métrica</span>
            </TableHead>
            <TableHead className="text-end">Com a tone</TableHead>
            <TableHead className="text-end">Grupo de controle</TableHead>
            <TableHead className="text-end">Uplift (IC 95%)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          <TableRow>
            <TableHead scope="row" className="ps-0 font-normal text-foreground">
              Visitantes
            </TableHead>
            <TableCell className="text-end">
              <Valor texto={formatarInteiro(r.tone.visitantes)} />
            </TableCell>
            <TableCell className="text-end">
              <Valor texto={formatarInteiro(r.controle.visitantes)} />
            </TableCell>
            <TableCell className="text-end">
              <span className="sr-only">não se aplica</span>
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHead scope="row" className="ps-0 font-normal text-foreground">
              Conversão
            </TableHead>
            <TableCell className="text-end">
              <Taxa c={r.tone.conversao} />
            </TableCell>
            <TableCell className="text-end">
              <Taxa c={r.controle.conversao} />
            </TableCell>
            <TableCell className="text-end">
              {uplift.conversao ? (
                <Diferenca
                  valor={formatarPontos(uplift.conversao.diferenca)}
                  de={formatarPontos(uplift.conversao.baixo)}
                  ate={formatarPontos(uplift.conversao.alto)}
                  extra={
                    uplift.conversao.relativo === null
                      ? null
                      : `${formatarFracao(uplift.conversao.relativo)} sobre o controle`
                  }
                />
              ) : (
                <SemComparacao />
              )}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableHead scope="row" className="ps-0 font-normal text-foreground">
              Receita por Visitante
            </TableHead>
            <TableCell className="text-end">
              <Valor texto={formatarMoeda(r.tone.receita_por_visitante, moeda)} />
            </TableCell>
            <TableCell className="text-end">
              <Valor texto={formatarMoeda(r.controle.receita_por_visitante, moeda)} />
            </TableCell>
            <TableCell className="text-end">
              {uplift.receita_por_visitante ? (
                <Diferenca
                  valor={formatarMoedaComSinal(uplift.receita_por_visitante.diferenca, moeda)}
                  de={formatarMoedaComSinal(uplift.receita_por_visitante.baixo, moeda)}
                  ate={formatarMoedaComSinal(uplift.receita_por_visitante.alto, moeda)}
                  extra={null}
                />
              ) : (
                <SemComparacao />
              )}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{conclusaoDoUplift(uplift.conversao)}</p>
        {!uplift.amostra.suficiente && (
          <p className="max-w-2xl text-sm text-muted-foreground">
            {uplift.amostra.necessaria_por_grupo === null
              ? "Ainda não há compras suficientes no Grupo de controle para estimar quantos Visitantes faltam."
              : `Para ver com segurança um Uplift de 20% na conversão, cada grupo precisa de cerca de ${formatarInteiro(uplift.amostra.necessaria_por_grupo)} Visitantes.`}
          </p>
        )}
      </div>
    </Secao>
  );
}

/** Sem Uplift ainda: os dois grupos não têm Clientes suficientes para comparar. */
function SemComparacao() {
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">ainda sem comparação</span>
    </span>
  );
}

function Taxa({ c }: { c: RespostaResultados["tone"]["conversao"] }) {
  if (!c) return <Valor texto={formatarFracao(null)} />;
  return (
    <span className="inline-flex flex-col items-end">
      {formatarFracao(c.taxa)}
      <span className="text-xs text-muted-foreground">
        {formatarFracao(c.baixo)} a {formatarFracao(c.alto)}
      </span>
    </span>
  );
}

function Diferenca({ valor, de, ate, extra }: { valor: string; de: string; ate: string; extra: string | null }) {
  return (
    <span className="inline-flex flex-col items-end">
      <span className="font-medium">{valor}</span>
      <span className="text-xs text-muted-foreground">
        {de} a {ate}
      </span>
      {extra && <span className="text-xs text-muted-foreground">{extra}</span>}
    </span>
  );
}

function Funil({ r }: { r: RespostaResultados }) {
  return (
    <Secao
      titulo="Funil da tone"
      descricao={`Visitantes que podem ver a tone, um por passo. Pedido atribuído é o que tem um Tom recomendado para ela. Grupos com menos de ${MINIMO_POR_CELULA} Clientes ficam como “—”.`}
    >
      <Indicadores itens={indicadoresDoFunil(r.funil, r.moeda)} />
    </Secao>
  );
}
