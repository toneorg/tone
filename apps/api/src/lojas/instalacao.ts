// Status da instalação de uma Loja (RF-804, issue #30), para o painel. Uma Loja por vez, como dona
// das tabelas: a rota já decidiu a Loja (`exigirLojaDaSessao`). Nada aqui conta Visitantes ou
// Clientes (RF-805): só datas e produtos.
import { DIAS_SINAL_POR_LINHA, type RespostaInstalacao } from "@tone/contracts";
import { exigirLinha, type Sql } from "../banco.ts";

export type RepositorioInstalacao = {
  /** Tudo de `RespostaInstalacao` menos a URL do loader, que é da rota (depende da URL pública). */
  instalacao(loja: string): Promise<Omit<RespostaInstalacao, "url_loader">>;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export function repositorioInstalacao(sql: Sql): RepositorioInstalacao {
  return {
    async instalacao(loja) {
      const linhaDaLoja = await sql<
        {
          status: RespostaInstalacao["status"];
          plataforma: RespostaInstalacao["plataforma"];
          shop: string | null;
          instalado_em: Date | null;
          desinstalado_em: Date | null;
          reautorizar: boolean;
          ultimo: Date | null;
          com_botao: number;
          sem_linha: number;
        }[]
      >`
        select l.status, l.plataforma,
          s.shop, s.instalado_em, s.desinstalado_em, s.reautorizar_desde is not null as reautorizar,
          (select max(em) from public.eventos
            where loja_id = l.id and tipo = 'botao_elegivel') as ultimo,
          (select count(*)::int from public.produtos_loja where loja_id = l.id and linha_id is not null) as com_botao,
          (select count(*)::int from public.produtos_loja where loja_id = l.id and linha_id is null) as sem_linha
        from public.lojas l left join public.lojas_shopify s on s.loja_id = l.id
        where l.id = ${loja}`;
      const l = exigirLinha(linhaDaLoja);

      const linhas = await sql<{ id: string; nome: string; produtos: number; ultimo_sinal: Date | null }[]>`
        select li.id, li.nome, count(p.id)::int as produtos,
          (select max(e.em) from public.eventos e
            where e.loja_id = ${loja} and e.tipo = 'botao_elegivel' and e.linha_id = li.id
              and e.em >= now() - make_interval(days => ${DIAS_SINAL_POR_LINHA})) as ultimo_sinal
        from public.linhas li join public.produtos_loja p on p.loja_id = li.loja_id and p.linha_id = li.id
        where li.loja_id = ${loja}
        group by li.id, li.nome
        order by lower(li.nome), li.id`;

      return {
        status: l.status,
        plataforma: l.plataforma,
        shopify:
          l.shop && l.instalado_em
            ? {
                shop: l.shop,
                instalado_em: l.instalado_em.toISOString(),
                desinstalado_em: iso(l.desinstalado_em),
                reautorizar: l.reautorizar,
              }
            : null,
        ultimo_carregamento: iso(l.ultimo),
        produtos: { com_botao: l.com_botao, sem_linha: l.sem_linha },
        linhas: linhas.map((li) => ({ ...li, ultimo_sinal: iso(li.ultimo_sinal) })),
      };
    },
  };
}
