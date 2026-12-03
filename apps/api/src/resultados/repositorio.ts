// Contagens de Resultados de uma Loja num período (RF-802, ADR 0006, issue #28). Só conta: o mínimo
// por célula (RF-805), as taxas, os intervalos e o Uplift saem de `calculo.ts`.
//
// - Comparação tone vs Grupo de controle por intenção de tratar: entra o Visitante que chegou a uma
//   PDP de base com Botão possível (`botao_elegivel`, que os dois grupos registram) no período, no
//   grupo gravado nele. Ele converte se tem Pedido a partir dessa primeira PDP até o fim do período;
//   a receita dele é a soma do total desses Pedidos (zero se não comprou).
// - Funil: só o grupo tone, Visitantes distintos em cada passo; Pedidos atribuídos e receita pelo
//   total do Pedido com algum item atribuído.
// - Receita só na moeda dos Pedidos do período (a mais comum): somar moedas não faz sentido. Pedido
//   em outra moeda não entra na conversão nem na receita.
// - Visitante apagado (LGPD) sai com os eventos: o Pedido dele fica só com o grupo e não entra na
//   comparação, que precisa do Visitante no denominador.
//
// Uma Loja por vez, como dona das tabelas: a rota já decidiu a Loja (`exigirLojaDaSessao`, a mesma
// regra do RLS). Não há soma entre Lojas aqui; se houver um dia, a Loja `demo` fica de fora
// (docs/decisoes.md).
import type { Grupo } from "@tone/contracts";
import type { Sql } from "../banco.ts";
import type { AcertoDeTom, RepositorioDevolucoes } from "../devolucoes/repositorio.ts";

/** `[inicio, fim)`, em ISO 8601. */
export type Intervalo = { inicio: string; fim: string };

export type ContagemDoGrupo = {
  visitantes: number;
  compradores: number;
  /** Receita média por Visitante e a variância amostral (Visitantes sem compra contam zero). */
  media: number;
  variancia: number;
};

export type ContagensResultados = {
  moeda: string;
  funil: {
    expostos: number;
    aberturas: number;
    recomendacoes: number;
    carrinho: number;
    pedidos_atribuidos: number;
    /** Clientes distintos por trás dos Pedidos atribuídos (Visitante, ou o Pedido sem Visitante). */
    clientes_atribuidos: number;
    receita: number;
  };
  grupos: Record<Grupo, ContagemDoGrupo>;
  acerto: AcertoDeTom;
};

export type RepositorioResultados = {
  contar(lojaId: string, intervalo: Intervalo): Promise<ContagensResultados>;
};

const VAZIO: ContagemDoGrupo = { visitantes: 0, compradores: 0, media: 0, variancia: 0 };

export function repositorioResultados(
  sql: Sql,
  devolucoes: Pick<RepositorioDevolucoes, "acertoDeTom">,
): RepositorioResultados {
  async function grupos(loja: string, { inicio, fim }: Intervalo, moeda: string) {
    const linhas = await sql<(ContagemDoGrupo & { grupo: Grupo })[]>`
      with elegiveis as (
        select visitante_id, grupo, min(em) as primeiro
        from public.eventos
        where loja_id = ${loja} and tipo = 'botao_elegivel' and em >= ${inicio} and em < ${fim}
        group by visitante_id, grupo
      ), por_visitante as (
        select e.grupo, count(p.id) > 0 as comprou, coalesce(sum(p.total), 0) as receita
        from elegiveis e
        left join public.pedidos p on p.loja_id = ${loja} and p.visitante_id = e.visitante_id
          and p.criado_em >= e.primeiro and p.criado_em < ${fim} and p.moeda = ${moeda}
        group by e.grupo, e.visitante_id
      )
      select grupo, count(*)::int as visitantes, (count(*) filter (where comprou))::int as compradores,
        avg(receita)::float8 as media, coalesce(var_samp(receita), 0)::float8 as variancia
      from por_visitante group by grupo`;
    const porGrupo = new Map(linhas.map(({ grupo, ...c }) => [grupo, c]));
    return { tone: porGrupo.get("tone") ?? VAZIO, controle: porGrupo.get("controle") ?? VAZIO };
  }

  async function funil(loja: string, { inicio, fim }: Intervalo, moeda: string) {
    const [eventos, recomendacoes, pedidos] = await Promise.all([
      sql<{ expostos: number; aberturas: number; carrinho: number }[]>`
        select
          (count(distinct visitante_id) filter (where tipo in ('botao_visto', 'selo_visto')))::int as expostos,
          (count(distinct visitante_id) filter (where tipo = 'widget_aberto'))::int as aberturas,
          (count(distinct visitante_id) filter (where tipo = 'carrinho'))::int as carrinho
        from public.eventos
        where loja_id = ${loja} and grupo = 'tone' and em >= ${inicio} and em < ${fim}
          and tipo in ('botao_visto', 'selo_visto', 'widget_aberto', 'carrinho')`,
      // O grupo vem do Visitante (Recomendação não grava grupo); nos eventos, a chave obriga o mesmo.
      sql<{ recomendacoes: number }[]>`
        select count(distinct r.visitante_id)::int as recomendacoes
        from public.recomendacoes r
        join public.visitantes v on v.loja_id = r.loja_id and v.id = r.visitante_id and v.grupo = 'tone'
        where r.loja_id = ${loja} and r.criado_em >= ${inicio} and r.criado_em < ${fim}`,
      sql<{ pedidos_atribuidos: number; clientes_atribuidos: number; receita: number }[]>`
        select count(*)::int as pedidos_atribuidos,
          count(distinct coalesce(p.visitante_id, p.id::text))::int as clientes_atribuidos,
          coalesce(sum(p.total), 0)::float8 as receita
        from public.pedidos p
        where p.loja_id = ${loja} and p.criado_em >= ${inicio} and p.criado_em < ${fim} and p.moeda = ${moeda}
          and exists (
            select 1 from public.pedido_itens pi
            where pi.loja_id = p.loja_id and pi.pedido_id = p.id and pi.recomendacao_id is not null
          )`,
    ]);
    // Agregado sem `group by`: sempre uma linha.
    const [e, r, p] = [eventos[0], recomendacoes[0], pedidos[0]];
    if (!e || !r || !p) throw new Error("resultados_sem_linha");
    return { ...e, ...r, ...p };
  }

  async function moeda(loja: string, { inicio, fim }: Intervalo) {
    const [m] = await sql<{ moeda: string }[]>`
      select moeda from public.pedidos
      where loja_id = ${loja} and criado_em >= ${inicio} and criado_em < ${fim}
      group by moeda order by count(*) desc, moeda limit 1`;
    return m?.moeda ?? "BRL";
  }

  return {
    async contar(loja, intervalo) {
      const m = await moeda(loja, intervalo);
      const [g, f, acerto] = await Promise.all([
        grupos(loja, intervalo, m),
        funil(loja, intervalo, m),
        devolucoes.acertoDeTom(loja, intervalo),
      ]);
      return { moeda: m, funil: f, grupos: g, acerto };
    },
  };
}
