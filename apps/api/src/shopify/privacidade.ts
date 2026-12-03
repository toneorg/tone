// Webhooks obrigatórios de privacidade da Shopify (issue #23, RNF-09, LGPD). A Loja é a
// controladora e a tone, a operadora (RNF-07): a Shopify avisa, a tone apaga ou monta o que guarda.
//
// - `customers/redact`: apaga tudo o que liga a Cliente à Loja: os Visitantes com o id dela ou que
//   fizeram os pedidos dela (levam junto Perfil, Recomendações com a Âncora citada e eventos), as
//   Solicitações de dados dela, e dos pedidos dela os itens (Tom comprado, Pergunta de acerto,
//   Devolução por tom), o id dela, o Visitante e o id do pedido na Shopify. Do Pedido fica só grupo,
//   total, moeda e data, para contar no Grupo de controle (Uplift); sem grupo, ele sai inteiro.
// - `customers/data_request`: grava uma Solicitação de dados com o que a tone guarda dela. Sem envio
//   de e-mail: o Admin tone (ou o Lojista no painel) lê e entrega à Loja. Vence em 30 dias.
// - `shop/redact` (48 h depois de desinstalar): apaga Visitantes, Pedidos e Solicitações da Loja e
//   garante o token apagado. Ficam a Loja com catálogo e Curadoria de cor (não são dado pessoal), o
//   contador da Faixa (`uso_mensal`) e as evidências Âncora→Tom, que já não apontam para pedido nenhum.
//
// Tudo idempotente: a Shopify reenvia, e apagar de novo não acha nada. Nunca registrar no log o id da
// cliente, e-mail, telefone ou ids de pedido: só a Loja e contagens.
import { z } from "zod";
import type { Sql, Transacao } from "../banco.ts";
import { SEM_TOKENS } from "./instalacoes.ts";

export const TOPICOS_DE_PRIVACIDADE = ["customers/data_request", "customers/redact", "shop/redact"] as const;
export type TopicoDePrivacidade = (typeof TOPICOS_DE_PRIVACIDADE)[number];

export const ehTopicoDePrivacidade = (topico: string): topico is TopicoDePrivacidade =>
  (TOPICOS_DE_PRIVACIDADE as readonly string[]).includes(topico);

const Id = z.union([z.string().min(1).max(64), z.number().int().nonnegative()]).transform(String);

const CorpoRedact = z.object({
  customer: z.object({ id: Id }),
  orders_to_redact: z.array(Id).max(10_000).default([]),
});

const CorpoDataRequest = z.object({
  customer: z.object({ id: Id }),
  orders_requested: z.array(Id).max(10_000).default([]),
  data_request: z.object({ id: Id }),
});

/** A Cliente numa Loja: o id dela na plataforma e os pedidos que a Shopify diz serem dela. */
type ClienteNaLoja = { lojaId: string; cliente: string; pedidos: string[] };

export type ResultadoPrivacidade = { loja: string; [contagem: string]: string | number };

export type RepositorioPrivacidade = {
  /** `customers/redact`. `null` se a Shopify não é de Loja nenhuma. */
  apagarCliente(shop: string, cliente: string, pedidos: string[]): Promise<ResultadoPrivacidade | null>;
  /** `customers/data_request`. `null` se a Shopify não é de Loja nenhuma. */
  registrarSolicitacao(
    shop: string,
    solicitacao: string,
    cliente: string,
    pedidos: string[],
  ): Promise<ResultadoPrivacidade | null>;
  /** `shop/redact`. `null` se a loja não existe ou ainda está instalada (reinstalou depois). */
  apagarLoja(shop: string): Promise<ResultadoPrivacidade | null>;
};

async function lojaDoShop(tx: Transacao, shop: string): Promise<{ id: string; slug: string } | null> {
  const [loja] = await tx<{ id: string; slug: string }[]>`
    select l.id, l.slug from public.lojas_shopify s join public.lojas l on l.id = s.loja_id
    where s.shop = ${shop}`;
  return loja ?? null;
}

/** Pedidos da Cliente: com o id dela ou na lista da Shopify. */
const pedidosDela = (tx: Transacao, c: ClienteNaLoja) => tx`
  select id, visitante_id from public.pedidos
  where loja_id = ${c.lojaId} and (cliente_externo_id = ${c.cliente} or externo_id = any (${c.pedidos}::text[]))`;

/** Visitantes da Cliente: ligados ao id dela ou que fizeram os pedidos dela. */
const visitantesDela = (tx: Transacao, c: ClienteNaLoja) => tx`
  select id from public.visitantes
  where loja_id = ${c.lojaId}
    and (cliente_externo_id = ${c.cliente} or id in (
      select p.visitante_id from (${pedidosDela(tx, c)}) p where p.visitante_id is not null))`;

/** Linha + Tom com marca, para a Cliente ler (o id do Tom não diz nada a ela). */
const tomNomeado = (tx: Transacao, coluna: "pf.ancora_tom_id" | "r.ancora_tom_id" | "r.tom_id") => tx`(
  select json_build_object('marca', m.nome, 'linha', l.nome, 'codigo', t.codigo, 'nome', t.nome)
  from public.tons t join public.linhas l on l.id = t.linha_id join public.marcas m on m.id = l.marca_id
  where t.id = ${tx.unsafe(coluna)})`;

/** Tudo o que a tone guarda da Cliente na Loja, no formato da Solicitação de dados. */
async function dadosDaCliente(tx: Transacao, c: ClienteNaLoja): Promise<Record<string, unknown>> {
  const [dados] = await tx<{ visitantes: unknown; pedidos: unknown }[]>`
    select
      coalesce((
        select json_agg(json_build_object(
          'id', v.id, 'grupo', v.grupo, 'criado_em', v.criado_em, 'visto_em', v.visto_em,
          'perfil', (
            select json_build_object(
              'consentido_em', pf.consentido_em, 'atualizado_em', pf.atualizado_em, 'expira_em', pf.expira_em,
              'ancora', ${tomNomeado(tx, "pf.ancora_tom_id")}, 'quiz', pf.quiz, 'correcoes', pf.correcoes)
            from public.perfis pf where pf.loja_id = v.loja_id and pf.visitante_id = v.id),
          'recomendacoes', coalesce((
            select json_agg(json_build_object(
              'criado_em', r.criado_em, 'entrada', r.entrada,
              'linha', (select json_build_object('marca', m.nome, 'linha', l.nome)
                from public.linhas l join public.marcas m on m.id = l.marca_id where l.id = r.linha_id),
              'ancora', ${tomNomeado(tx, "r.ancora_tom_id")}, 'tom', ${tomNomeado(tx, "r.tom_id")},
              'alternativas', (select coalesce(json_agg(t.codigo order by t.posicao), '[]')
                from public.tons t where t.id = any (r.alternativas)),
              'confianca', r.confianca, 'sem_tom', r.sem_tom) order by r.criado_em)
            from public.recomendacoes r where r.loja_id = v.loja_id and r.visitante_id = v.id), '[]'),
          'eventos', coalesce((
            select json_agg(json_build_object('tipo', e.tipo, 'em', e.em) order by e.em)
            from public.eventos e where e.loja_id = v.loja_id and e.visitante_id = v.id), '[]')
        ) order by v.criado_em)
        from public.visitantes v where v.loja_id = ${c.lojaId} and v.id in (${visitantesDela(tx, c)})
      ), '[]') as visitantes,
      coalesce((
        select json_agg(json_build_object(
          'pedido', p.externo_id, 'origem', p.origem, 'total', p.total, 'moeda', p.moeda,
          'criado_em', p.criado_em, 'entregue_em', p.entregue_em,
          'itens', coalesce((
            select json_agg(json_build_object(
              'variante', i.variante_externo_id, 'qtd', i.qtd, 'preco', i.preco,
              'recomendado', i.recomendacao_id is not null,
              'pergunta_de_acerto', (select json_build_object('resposta', a.resposta, 'respondido_em', a.respondido_em)
                from public.acertos a where a.pedido_item_id = i.id and a.resposta is not null),
              'devolucao_por_tom', (select json_build_object('motivo', d.motivo, 'data', d.data)
                from public.devolucoes d where d.pedido_item_id = i.id)))
            from public.pedido_itens i where i.loja_id = p.loja_id and i.pedido_id = p.id), '[]')
        ) order by p.criado_em)
        from public.pedidos p where p.id in (select id from (${pedidosDela(tx, c)}) x)
      ), '[]') as pedidos`;
  return { cliente: c.cliente, ...dados };
}

export function repositorioPrivacidade(sql: Sql): RepositorioPrivacidade {
  return {
    apagarCliente: (shop, cliente, pedidos) =>
      sql.begin(async (tx) => {
        const loja = await lojaDoShop(tx, shop);
        if (!loja) return null;
        const c = { lojaId: loja.id, cliente, pedidos };
        // Os pedidos antes dos Visitantes: apagar o Visitante desliga o `visitante_id` do Pedido.
        const seus = (await pedidosDela(tx, c)).map((p) => p.id as string);
        const visitantes = await tx`
          delete from public.visitantes where loja_id = ${loja.id} and id in (${visitantesDela(tx, c)})`;
        // Os itens dizem o Tom que ela comprou (cor) e levam junto Pergunta de acerto e Devolução por tom.
        await tx`delete from public.pedido_itens where loja_id = ${loja.id} and pedido_id = any (${seus}::uuid[])`;
        const semGrupo = await tx`
          delete from public.pedidos where id = any (${seus}::uuid[]) and grupo is null`;
        // O id do pedido na Shopify leva de volta a ela: vira o id interno, que não diz nada. Um
        // `orders/create` do mesmo pedido depois disso gravaria de novo; aceito: o redact chega 10
        // dias ou mais depois do pedido da Cliente, e a Shopify reenvia webhooks por no máximo 48 h.
        await tx`
          update public.pedidos set visitante_id = null, cliente_externo_id = null, externo_id = 'apagado-' || id
          where id = any (${seus}::uuid[])`;
        await tx`
          delete from public.solicitacoes_de_dados where loja_id = ${loja.id} and cliente_externo_id = ${cliente}`;
        return {
          loja: loja.slug,
          visitantes: visitantes.count,
          pedidos_anonimizados: seus.length - semGrupo.count,
          pedidos_apagados: semGrupo.count,
        };
      }),

    registrarSolicitacao: (shop, solicitacao, cliente, pedidos) =>
      sql.begin(async (tx) => {
        const loja = await lojaDoShop(tx, shop);
        if (!loja) return null;
        // Reenvio da mesma solicitação: não monta tudo de novo.
        const [existe] = await tx`
          select 1 from public.solicitacoes_de_dados where loja_id = ${loja.id} and externo_id = ${solicitacao}`;
        if (existe) return { loja: loja.slug, nova: 0 };
        const dados = await dadosDaCliente(tx, { lojaId: loja.id, cliente, pedidos });
        // O prazo de 30 dias é o default de `expira_em` na migration.
        const nova = await tx`
          insert into public.solicitacoes_de_dados (loja_id, externo_id, cliente_externo_id, dados)
          values (${loja.id}, ${solicitacao}, ${cliente}, ${tx.json(dados as never)})
          on conflict (loja_id, externo_id) do nothing`;
        return { loja: loja.slug, nova: nova.count };
      }),

    apagarLoja: (shop) =>
      sql.begin(async (tx) => {
        const [inst] = await tx<{ lojaId: string; slug: string }[]>`
          update public.lojas_shopify s set ${tx(SEM_TOKENS)}
          from public.lojas l
          where s.shop = ${shop} and s.desinstalado_em is not null and l.id = s.loja_id
          returning s.loja_id as "lojaId", l.slug`;
        if (!inst) return null;
        const visitantes = await tx`delete from public.visitantes where loja_id = ${inst.lojaId}`;
        const pedidos = await tx`delete from public.pedidos where loja_id = ${inst.lojaId}`;
        await tx`delete from public.solicitacoes_de_dados where loja_id = ${inst.lojaId}`;
        return { loja: inst.slug, visitantes: visitantes.count, pedidos: pedidos.count };
      }),
  };
}

/**
 * Trata um webhook de privacidade já autenticado (HMAC). Devolve os campos do log (sem dado pessoal),
 * `{ loja: null }` para loja desconhecida, ou `null` para corpo inválido.
 */
export async function tratarWebhookDePrivacidade(
  repo: RepositorioPrivacidade,
  topico: TopicoDePrivacidade,
  shop: string,
  corpo: string,
): Promise<ResultadoPrivacidade | { loja: null } | null> {
  let json: unknown;
  try {
    json = JSON.parse(corpo);
  } catch {
    return null;
  }
  let resultado: ResultadoPrivacidade | null;
  if (topico === "shop/redact") {
    resultado = await repo.apagarLoja(shop);
  } else if (topico === "customers/redact") {
    const p = CorpoRedact.safeParse(json);
    if (!p.success) return null;
    resultado = await repo.apagarCliente(shop, p.data.customer.id, p.data.orders_to_redact);
  } else {
    const p = CorpoDataRequest.safeParse(json);
    if (!p.success) return null;
    resultado = await repo.registrarSolicitacao(
      shop,
      p.data.data_request.id,
      p.data.customer.id,
      p.data.orders_requested,
    );
  }
  return resultado ?? { loja: null };
}
