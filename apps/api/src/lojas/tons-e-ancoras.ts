// "Tons e âncoras" do painel (RF-803, issue #29). A API conecta como dona das tabelas: a Loja já
// foi decidida na rota (`exigirLojaDaSessao`, a mesma regra do RLS), e toda consulta filtra por ela.
//
// Conta Clientes (Visitantes distintos), nunca Recomendações: quem refaz o Quiz três vezes é uma
// Cliente. Célula com menos de 20 Clientes sai sem número (RF-805); a ordem entre elas não segue a
// contagem, para a posição não revelar o que o número esconderia.
import {
  type ClientesNaCelula,
  DIAS_TONS_E_ANCORAS,
  type LinhaCitada,
  type LinhaNosTons,
  MAX_CITADAS,
  MAX_RUPTURAS,
  MAX_TONS_POR_LINHA,
  type MarcaCitada,
  MINIMO_POR_CELULA,
  type PeriodoDoPainel,
  type RespostaAncorasDoPainel,
  type RespostaTonsDoPainel,
  type RupturaDoPainel,
  type TomDoPainel,
} from "@tone/contracts";
import type { Sql } from "../banco.ts";

export type RepositorioTonsEAncoras = {
  tons(loja: string, agora?: Date): Promise<RespostaTonsDoPainel>;
  ancoras(loja: string, agora?: Date): Promise<RespostaAncorasDoPainel>;
};

const temNumero = (n: number) => n >= MINIMO_POR_CELULA;
const celula = (n: number): ClientesNaCelula => (temNumero(n) ? n : null);
/**
 * Fração só com as duas pontas fora da amostra pequena: 3 de 100 diria "3 Clientes". Zero pode
 * aparecer (não aponta ninguém).
 */
const fracao = (parte: number, total: number) =>
  temNumero(total) && (parte === 0 || temNumero(parte)) ? parte / total : null;

function periodoAte(agora: Date): PeriodoDoPainel {
  const de = new Date(agora.getTime() - DIAS_TONS_E_ANCORAS * 24 * 60 * 60_000);
  return { de: de.toISOString(), ate: agora.toISOString() };
}

/**
 * Células com número primeiro, da maior para a menor; depois as de amostra pequena. Empates e as
 * de amostra pequena seguem `ordemNatural` (a ordem da Linha, ou o nome).
 */
function ordenarECortar<T extends { n: number }>(itens: T[], ordemNatural: (a: T, b: T) => number, max: number) {
  const grande = (x: T) => temNumero(x.n);
  return [...itens]
    .sort((a, b) => {
      if (grande(a) !== grande(b)) return grande(a) ? -1 : 1;
      return (grande(a) ? b.n - a.n : 0) || ordemNatural(a, b);
    })
    .slice(0, max);
}

const comparar = new Intl.Collator("pt-BR").compare;
const porNome = (a: { nome: string }, b: { nome: string }) => comparar(a.nome, b.nome);

type LinhaTom = TomDoPainel & { n: number; posicao: number };
const tomDoPainel = ({ id, codigo, nome, hex }: LinhaTom): TomDoPainel => ({ id, codigo, nome, hex });
const porPosicao = (a: LinhaTom, b: LinhaTom) => a.posicao - b.posicao || comparar(a.codigo, b.codigo);

export function repositorioTonsEAncoras(sql: Sql): RepositorioTonsEAncoras {
  /** Recomendações da Loja no período (fragmento; cada consulta leva o seu). */
  const recomendacoes = (loja: string, p: PeriodoDoPainel) => sql`
    select r.visitante_id, r.linha_id, r.tom_id, r.sem_tom, r.ancora_tom_id
    from public.recomendacoes r
    where r.loja_id = ${loja} and r.criado_em >= ${p.de}::timestamptz and r.criado_em < ${p.ate}::timestamptz`;

  return {
    async tons(loja, agora = new Date()) {
      const p = periodoAte(agora);
      const [[total], linhas, tons, rupturas] = await Promise.all([
        sql<{ n: number; sem_tom: number }[]>`
          with r as (${recomendacoes(loja, p)})
          select count(distinct visitante_id)::int as n,
                 (count(distinct visitante_id) filter (where sem_tom))::int as sem_tom
          from r`,
        sql<{ id: string; nome: string; n: number; sem_tom: number }[]>`
          with r as (${recomendacoes(loja, p)})
          select l.id, l.nome, count(distinct r.visitante_id)::int as n,
                 (count(distinct r.visitante_id) filter (where r.sem_tom))::int as sem_tom
          from r join public.linhas l on l.id = r.linha_id
          group by l.id, l.nome`,
        sql<(LinhaTom & { linha_id: string })[]>`
          with r as (${recomendacoes(loja, p)})
          select t.linha_id, t.id, t.codigo, t.nome, t.hex, t.posicao, count(distinct r.visitante_id)::int as n
          from r join public.tons t on t.id = r.tom_id
          group by t.id`,
        sql<(LinhaTom & { linha: string; em_estoque_agora: boolean })[]>`
          select t.id, t.codigo, t.nome, t.hex, t.posicao, l.nome as linha,
                 count(distinct e.visitante_id)::int as n,
                 exists (
                   select 1 from public.variantes_loja v
                   where v.loja_id = ${loja} and v.tom_id = t.id and v.em_estoque
                 ) as em_estoque_agora
          from public.eventos e
          join public.recomendacoes r on r.loja_id = e.loja_id and r.id = e.recomendacao_id
          join public.tons t on t.id = r.tom_id
          join public.linhas l on l.id = t.linha_id
          where e.loja_id = ${loja} and e.tipo = 'ruptura'
            and e.em >= ${p.de}::timestamptz and e.em < ${p.ate}::timestamptz
          group by t.id, l.nome`,
      ]);

      const linhasDoPainel: LinhaNosTons[] = [...linhas].sort(porNome).map((l) => ({
        id: l.id,
        nome: l.nome,
        clientes: celula(l.n),
        fracao_sem_tom: fracao(l.sem_tom, l.n),
        tons: ordenarECortar(
          tons.filter((t) => t.linha_id === l.id),
          porPosicao,
          MAX_TONS_POR_LINHA,
        ).map((t) => ({ ...tomDoPainel(t), clientes: celula(t.n) })),
      }));

      const rupturasDoPainel: RupturaDoPainel[] = ordenarECortar(
        rupturas,
        (a, b) => comparar(a.linha, b.linha) || porPosicao(a, b),
        MAX_RUPTURAS,
      ).map((t) => ({
        ...tomDoPainel(t),
        linha: t.linha,
        clientes: celula(t.n),
        em_estoque_agora: t.em_estoque_agora,
      }));

      const n = total?.n ?? 0;
      return {
        periodo: p,
        clientes: celula(n),
        fracao_sem_tom: fracao(total?.sem_tom ?? 0, n),
        linhas: linhasDoPainel,
        rupturas: rupturasDoPainel,
      };
    },

    async ancoras(loja, agora = new Date()) {
      const p = periodoAte(agora);
      const citadas = sql`
        with r as (${recomendacoes(loja, p)})
        select r.visitante_id, m.id as marca_id, m.nome as marca, l.id as linha_id, l.nome as linha
        from r
        join public.tons t on t.id = r.ancora_tom_id
        join public.linhas l on l.id = t.linha_id
        join public.marcas m on m.id = l.marca_id`;
      const [[total], marcas, linhas] = await Promise.all([
        sql<{ n: number }[]>`with c as (${citadas}) select count(distinct visitante_id)::int as n from c`,
        sql<{ nome: string; n: number }[]>`
          with c as (${citadas})
          select marca as nome, count(distinct visitante_id)::int as n from c group by marca_id, marca`,
        sql<{ marca: string; nome: string; n: number }[]>`
          with c as (${citadas})
          select marca, linha as nome, count(distinct visitante_id)::int as n from c group by linha_id, marca, linha`,
      ]);

      const marcasCitadas: MarcaCitada[] = ordenarECortar(marcas, porNome, MAX_CITADAS).map((m) => ({
        nome: m.nome,
        clientes: celula(m.n),
      }));
      const linhasCitadas: LinhaCitada[] = ordenarECortar(
        linhas,
        (a, b) => comparar(a.marca, b.marca) || porNome(a, b),
        MAX_CITADAS,
      ).map((l) => ({ marca: l.marca, nome: l.nome, clientes: celula(l.n) }));

      return { periodo: p, clientes: celula(total?.n ?? 0), marcas: marcasCitadas, linhas: linhasCitadas };
    },
  };
}
