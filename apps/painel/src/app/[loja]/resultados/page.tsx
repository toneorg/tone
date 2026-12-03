import {
  DIAS_PADRAO_RESULTADOS,
  MAX_DIAS_RESULTADOS,
  MINIMO_POR_CELULA,
  PeriodoResultados,
  type RespostaResultados,
  resolverPeriodo,
} from "@tone/contracts";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BOTAO_PRINCIPAL, CAMPO } from "@/componentes/estilos.ts";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import {
  conclusaoDoUplift,
  formatarData,
  formatarFracao,
  formatarInteiro,
  formatarMoeda,
  formatarMoedaComSinal,
  formatarPontos,
} from "./formatar.ts";

export const metadata: Metadata = { title: "Resultados" };

const PAINEL = "flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised sm:p-6";

const umValor = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);

/** Resultados da Loja (RF-802, RF-805): Uplift contra o Grupo de controle, funil e Acerto de tom. */
export default async function Resultados({ params, searchParams }: PageProps<"/[loja]/resultados">) {
  const { loja } = await params;
  const busca = await searchParams;
  // A mesma regra da API: período fora dela não vai para a API, e a tela diz por quê.
  const pedido = PeriodoResultados.safeParse({ de: umValor(busca.de), ate: umValor(busca.ate) });
  const periodo = pedido.success ? resolverPeriodo(pedido.data) : null;
  const aviso = periodo
    ? null
    : `Escolha um período de até ${MAX_DIAS_RESULTADOS} dias, com “De” antes de “Até”. Mostrando os últimos ${DIAS_PADRAO_RESULTADOS} dias.`;
  const r = await lerOuSair((await apiDaSessao()).resultados(loja, periodo ?? {}));

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Resultados</h1>
        <p className="text-small text-graphite">
          De {formatarData(r.periodo.de)} a {formatarData(r.periodo.ate)}, no horário de Brasília.
        </p>
      </div>
      <FormPeriodo de={r.periodo.de} ate={r.periodo.ate} aviso={aviso} />
      <Comparacao r={r} />
      <Funil r={r} />
      <section aria-labelledby="acerto" className={PAINEL}>
        <h2 id="acerto" className="text-ui">
          Acerto de tom
        </h2>
        <p className="font-display text-3xl">{formatarFracao(r.acerto_de_tom.fracao)}</p>
        <p className="text-small text-graphite">
          {r.acerto_de_tom.avaliados === null
            ? `Menos de ${MINIMO_POR_CELULA} itens de Pedidos atribuídos com Pergunta de acerto respondida ou Devolução por tom.`
            : `De ${formatarInteiro(r.acerto_de_tom.avaliados)} itens de Pedidos atribuídos avaliados pela Pergunta de acerto ou por Devolução por tom.`}
        </p>
      </section>
      <p className="text-caption text-graphite">
        Números com menos de {MINIMO_POR_CELULA} Clientes aparecem como “amostra pequena”, para proteger quem compra.
      </p>
    </>
  );
}

function FormPeriodo({ de, ate, aviso }: { de: string; ate: string; aviso: string | null }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-small">
        De
        <input type="date" name="de" defaultValue={de} required className={CAMPO} />
      </label>
      <label className="flex flex-col gap-1 text-small">
        Até
        <input type="date" name="ate" defaultValue={ate} required className={CAMPO} />
      </label>
      <button type="submit" className={BOTAO_PRINCIPAL}>
        Ver período
      </button>
      {aviso && (
        <p role="status" className="basis-full text-small text-alert">
          {aviso}
        </p>
      )}
    </form>
  );
}

function Comparacao({ r }: { r: RespostaResultados }) {
  const { uplift, moeda } = r;
  return (
    <section aria-labelledby="comparacao" className={PAINEL}>
      <div className="flex flex-col gap-1">
        <h2 id="comparacao" className="text-ui">
          tone vs Grupo de controle
        </h2>
        <p className="text-small text-graphite">
          Visitantes que chegaram a uma página de base. O Grupo de controle é sorteado e não vê a tone.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-small">
          <thead className="text-graphite">
            <tr>
              <th scope="col" className="py-2 font-normal">
                <span className="sr-only">Métrica</span>
              </th>
              <th scope="col" className="py-2 font-normal">
                Com a tone
              </th>
              <th scope="col" className="py-2 font-normal">
                Grupo de controle
              </th>
              <th scope="col" className="py-2 font-normal">
                Uplift (IC 95%)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule tabular-nums">
            <tr>
              <th scope="row" className="py-3 font-normal">
                Visitantes
              </th>
              <td className="py-3">{formatarInteiro(r.tone.visitantes)}</td>
              <td className="py-3">{formatarInteiro(r.controle.visitantes)}</td>
              <td className="py-3" />
            </tr>
            <tr>
              <th scope="row" className="py-3 font-normal">
                Conversão
              </th>
              <td className="py-3">{taxa(r.tone.conversao)}</td>
              <td className="py-3">{taxa(r.controle.conversao)}</td>
              <td className="py-3">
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
                  "—"
                )}
              </td>
            </tr>
            <tr>
              <th scope="row" className="py-3 font-normal">
                Receita por Visitante
              </th>
              <td className="py-3">{formatarMoeda(r.tone.receita_por_visitante, moeda)}</td>
              <td className="py-3">{formatarMoeda(r.controle.receita_por_visitante, moeda)}</td>
              <td className="py-3">
                {uplift.receita_por_visitante ? (
                  <Diferenca
                    valor={formatarMoedaComSinal(uplift.receita_por_visitante.diferenca, moeda)}
                    de={formatarMoedaComSinal(uplift.receita_por_visitante.baixo, moeda)}
                    ate={formatarMoedaComSinal(uplift.receita_por_visitante.alto, moeda)}
                    extra={null}
                  />
                ) : (
                  "—"
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-ui">{conclusaoDoUplift(uplift.conversao)}</p>
      {!uplift.amostra.suficiente && (
        <p className="rounded-input bg-accent-soft px-4 py-3 text-small">
          <strong className="font-medium">Amostra insuficiente.</strong>{" "}
          {uplift.amostra.necessaria_por_grupo === null
            ? "Ainda não há compras suficientes no Grupo de controle para estimar quantos Visitantes faltam."
            : `Para ver com segurança um Uplift de 20% na conversão, cada grupo precisa de cerca de ${formatarInteiro(uplift.amostra.necessaria_por_grupo)} Visitantes.`}
        </p>
      )}
    </section>
  );
}

function taxa(c: RespostaResultados["tone"]["conversao"]): ReactNode {
  if (!c) return formatarFracao(null);
  return (
    <span className="flex flex-col">
      {formatarFracao(c.taxa)}
      <span className="text-caption text-graphite">
        {formatarFracao(c.baixo)} a {formatarFracao(c.alto)}
      </span>
    </span>
  );
}

function Diferenca({ valor, de, ate, extra }: { valor: string; de: string; ate: string; extra: string | null }) {
  return (
    <span className="flex flex-col">
      <span className="text-ui">{valor}</span>
      <span className="text-caption text-graphite">
        {de} a {ate}
      </span>
      {extra && <span className="text-caption text-graphite">{extra}</span>}
    </span>
  );
}

function Funil({ r }: { r: RespostaResultados }) {
  const f = r.funil;
  const passos: [string, string][] = [
    ["Viram o Botão ou o Selo", formatarInteiro(f.expostos)],
    ["Abriram a tone", formatarInteiro(f.aberturas)],
    ["Receberam Recomendação", formatarInteiro(f.recomendacoes)],
    ["Adicionaram ao carrinho", formatarInteiro(f.carrinho)],
    ["Pedidos atribuídos", formatarInteiro(f.pedidos_atribuidos)],
    ["Receita dos Pedidos atribuídos", formatarMoeda(f.receita, r.moeda)],
  ];
  return (
    <section aria-labelledby="funil" className={PAINEL}>
      <div className="flex flex-col gap-1">
        <h2 id="funil" className="text-ui">
          Funil da tone
        </h2>
        <p className="text-small text-graphite">
          Visitantes que podem ver a tone, um por passo. Pedido atribuído é o que tem um Tom recomendado para ela.
        </p>
      </div>
      <dl className="grid gap-px overflow-hidden rounded-input bg-rule sm:grid-cols-3">
        {passos.map(([nome, valor]) => (
          <div key={nome} className="flex flex-col gap-1 bg-surface p-4">
            <dt className="text-small text-graphite">{nome}</dt>
            <dd className="font-display text-2xl tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
