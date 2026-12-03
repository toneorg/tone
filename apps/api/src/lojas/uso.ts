// Consumo da Faixa de uma Loja (RF-804, RF-307, issue #30): o contador de Recomendações cobradas
// (`uso_mensal`), que é o número da cobrança, e a Faixa contratada. Uma Loja por vez, como dona das
// tabelas: a rota já decidiu a Loja (`exigirLojaDaSessao`).
import { MESES_DE_USO, type RespostaUso } from "@tone/contracts";
import { exigirLinha, type Sql } from "../banco.ts";

export type RepositorioUso = {
  uso(loja: string): Promise<RespostaUso>;
};

export function repositorioUso(sql: Sql): RepositorioUso {
  return {
    async uso(loja) {
      // Os meses em São Paulo, do atual para trás, com zero nos que não têm linha em `uso_mensal`.
      const linhas = await sql<{ faixa: string; teto: number | null; meses: RespostaUso["meses"] }[]>`
        with meses as (
          select (date_trunc('month', now() at time zone 'America/Sao_Paulo') - make_interval(months => n))::date as mes
          from generate_series(0, ${MESES_DE_USO - 1}) n
        )
        select l.faixa, l.faixa_teto as teto,
          (select jsonb_agg(jsonb_build_object(
              'mes', to_char(m.mes, 'YYYY-MM'),
              'recomendacoes_cobradas', coalesce(u.recomendacoes_cobradas, 0)
            ) order by m.mes desc)
           from meses m left join public.uso_mensal u on u.loja_id = l.id and u.mes = m.mes) as meses
        from public.lojas l where l.id = ${loja}`;
      return exigirLinha(linhas);
    },
  };
}
