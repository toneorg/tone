// Devoluções por tom no banco (RF-701, RF-702, issue #26).
//
// - Casa cada Devolução com o item do Pedido: pedido pelo id na plataforma (`pedidos.externo_id`),
//   item pela variante (`pedido_itens.variante_externo_id`) ou, sem ela, pelo SKU da Variante do
//   catálogo. Sem item não há Devolução (`devolucoes.pedido_item_id` é obrigatório).
// - Uma Devolução por item: mandar de novo atualiza motivo, data e origem (vale a última).
// - Evidência Âncora→Tom para a Curadoria de cor: com motivo de tom (`mais_claro`, `mais_escuro`,
//   `subtom`) num item atribuído a uma Recomendação por Âncora, grava sinal -1 para o par (Tom da
//   Âncora, Tom comprado). A Devolução prevalece sobre a Pergunta de acerto do mesmo item (RF-702):
//   a evidência da Pergunta desse item sai. Motivo `outro` não diz nada do Tom: sem evidência, e a
//   Pergunta de acerto do item continua valendo.
// - Apagamento (LGPD, shopify/privacidade.ts): a Devolução sai em cascata com o item; a evidência
//   fica, sem apontar para o item (`on delete set null`).
//
// Tudo como dona das tabelas (ignora o RLS): quem chama já conferiu que a credencial é desta Loja
// (rotas/devolucoes.ts), e evidência só a API escreve.
import { type CorpoDevolucao, type ErroDeDevolucao, MOTIVOS_DE_TOM, type MotivoDevolucao } from "@tone/contracts";
import type { Sql, Transacao } from "../banco.ts";

export type OrigemDevolucao = "api" | "csv";

export type ResultadoDevolucao =
  | { ok: true; id: string; nova: boolean; evidencia: boolean }
  | { ok: false; erro: Extract<ErroDeDevolucao, "pedido_nao_encontrado" | "item_nao_encontrado"> };

/**
 * Acerto de tom de uma Loja num período de Pedidos. `fracao` nula sem item avaliado. `clientes`: as
 * Clientes distintas por trás dos itens avaliados (Visitante, ou o Pedido sem Visitante), para o
 * mínimo por célula do painel (RF-805).
 */
export type AcertoDeTom = { certos: number; avaliados: number; clientes: number; fracao: number | null };

export type RepositorioDevolucoes = {
  /** Grava as Devoluções numa transação; o resultado vem na mesma ordem da entrada. */
  registrar(lojaId: string, devolucoes: CorpoDevolucao[], origem: OrigemDevolucao): Promise<ResultadoDevolucao[]>;
  /**
   * Acerto de tom (CONTEXT.md) dos Pedidos atribuídos criados em `[inicio, fim)` (ISO 8601): por item atribuído,
   * a Devolução com motivo de tom conta como errado e prevalece; senão vale a Pergunta de acerto
   * (`certo` conta como certo, as correções como errado). `ainda_nao_usei`, sem resposta e Devolução
   * `outro` sem resposta não entram. Cada item conta uma vez (Pedido + Variante, RF-702).
   */
  acertoDeTom(lojaId: string, intervalo?: { inicio?: string; fim?: string }): Promise<AcertoDeTom>;
};

/** O que se grava de um item do Pedido. */
type DevolucaoDoItem = { motivo: MotivoDevolucao; data: string };

type Casado = DevolucaoDoItem & { tem_pedido: boolean; item_id: string | null };

async function casarItens(tx: Transacao, lojaId: string, devolucoes: CorpoDevolucao[]): Promise<Casado[]> {
  const entrada = devolucoes.map((d, n) => ({ ...d, n, variante: d.variante ?? null, sku: d.sku ?? null }));
  return tx<Casado[]>`
    select p.id is not null as tem_pedido, i.id as item_id, e.motivo, e.data
    from jsonb_to_recordset(${tx.json(entrada)}::jsonb)
      as e(n int, pedido text, variante text, sku text, motivo text, data text)
    left join public.pedidos p on p.loja_id = ${lojaId} and p.externo_id = e.pedido
    left join lateral (
      select pi.id from public.pedido_itens pi
      left join public.variantes_loja v on v.loja_id = pi.loja_id and v.id = pi.variante_id
      where pi.loja_id = ${lojaId} and pi.pedido_id = p.id
        and (pi.variante_externo_id = e.variante or (e.variante is null and v.sku = e.sku))
      order by pi.id limit 1
    ) i on true
    order by e.n`;
}

type Gravada = { id: string; pedido_item_id: string; nova: boolean };

async function gravar(
  tx: Transacao,
  lojaId: string,
  porItem: Map<string, DevolucaoDoItem>,
  origem: OrigemDevolucao,
): Promise<Gravada[]> {
  if (porItem.size === 0) return [];
  const linhas = [...porItem].map(([item, d]) => ({ item, motivo: d.motivo, data: d.data }));
  // `xmax = 0` só na linha recém-inserida: distingue nova de atualizada no mesmo comando.
  return tx<Gravada[]>`
    insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem)
    select ${lojaId}, x.item, x.motivo, x.data::date, ${origem}
    from jsonb_to_recordset(${tx.json(linhas)}::jsonb) as x(item uuid, motivo text, data text)
    on conflict (pedido_item_id) do update
      set motivo = excluded.motivo, data = excluded.data, origem = excluded.origem
    returning id, pedido_item_id, (xmax = 0) as nova`;
}

/** Refaz a evidência dos itens: tira a anterior (e a da Pergunta, quando a Devolução é de tom) e grava a nova. */
async function refazerEvidencias(
  tx: Transacao,
  lojaId: string,
  porItem: Map<string, DevolucaoDoItem>,
): Promise<Set<string>> {
  const itens = [...porItem.keys()];
  if (itens.length === 0) return new Set();
  const deTom = [...porItem].filter(([, d]) => MOTIVOS_DE_TOM.includes(d.motivo)).map(([item]) => item);
  await tx`
    delete from public.evidencias
    where pedido_item_id = any (${itens}::uuid[])
      and (origem = 'devolucao' or (origem = 'acerto' and pedido_item_id = any (${deTom}::uuid[])))`;
  if (deTom.length === 0) return new Set();
  const gravadas = await tx<{ pedido_item_id: string }[]>`
    insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id)
    select r.ancora_tom_id, v.tom_id, -1, 'devolucao', pi.id
    from public.pedido_itens pi
    join public.recomendacoes r on r.loja_id = pi.loja_id and r.id = pi.recomendacao_id
    join public.variantes_loja v on v.loja_id = pi.loja_id and v.id = pi.variante_id
    where pi.loja_id = ${lojaId} and pi.id = any (${deTom}::uuid[])
      and r.ancora_tom_id is not null and v.tom_id is not null
    returning pedido_item_id`;
  return new Set(gravadas.map((g) => g.pedido_item_id));
}

export function repositorioDevolucoes(sql: Sql): RepositorioDevolucoes {
  return {
    registrar: (lojaId, devolucoes, origem) =>
      sql.begin(async (tx) => {
        const casados = await casarItens(tx, lojaId, devolucoes);
        // Mesmo item duas vezes na entrada: vale a última (a importação marca as anteriores como repetidas).
        const porItem = new Map<string, DevolucaoDoItem>();
        for (const c of casados) if (c.item_id) porItem.set(c.item_id, { motivo: c.motivo, data: c.data });
        const gravadas = new Map((await gravar(tx, lojaId, porItem, origem)).map((g) => [g.pedido_item_id, g]));
        const comEvidencia = await refazerEvidencias(tx, lojaId, porItem);
        return casados.map((c): ResultadoDevolucao => {
          if (!c.tem_pedido) return { ok: false, erro: "pedido_nao_encontrado" };
          const g = c.item_id ? gravadas.get(c.item_id) : undefined;
          if (!g) return { ok: false, erro: "item_nao_encontrado" };
          return { ok: true, id: g.id, nova: g.nova, evidencia: comEvidencia.has(g.pedido_item_id) };
        });
      }),

    async acertoDeTom(lojaId, { inicio = null, fim = null } = {}) {
      const [r] = await sql<{ certos: number; avaliados: number; clientes: number }[]>`
        with itens as (
          select case
            when d.motivo = any (${MOTIVOS_DE_TOM as string[]}::text[]) then false
            when a.resposta = 'certo' then true
            when a.resposta is not null and a.resposta <> 'ainda_nao_usei' then false
          end as certo,
          coalesce(p.visitante_id, p.id::text) as cliente
          from public.pedido_itens pi
          join public.pedidos p on p.loja_id = pi.loja_id and p.id = pi.pedido_id
          left join public.devolucoes d on d.pedido_item_id = pi.id
          left join public.acertos a on a.pedido_item_id = pi.id
          where pi.loja_id = ${lojaId} and pi.recomendacao_id is not null
            and (${inicio}::timestamptz is null or p.criado_em >= ${inicio}::timestamptz)
            and (${fim}::timestamptz is null or p.criado_em < ${fim}::timestamptz)
        )
        select (count(*) filter (where certo))::int as certos,
               (count(*) filter (where certo is not null))::int as avaliados,
               (count(distinct cliente) filter (where certo is not null))::int as clientes
        from itens`;
      const certos = r?.certos ?? 0;
      const avaliados = r?.avaliados ?? 0;
      return { certos, avaliados, clientes: r?.clientes ?? 0, fracao: avaliados ? certos / avaliados : null };
    },
  };
}
