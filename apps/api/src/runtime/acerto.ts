// Pergunta de acerto (RF-601 a RF-606, issue #24): qual item de Pedido atribuído está pendente para
// o Visitante, e o que fazer quando o cartão aparece, é fechado ou respondido. Toda regra de janela
// usa o relógio recebido (`relogio`), não o `now()` do banco, para os testes simularem os dias.
//
// Elegível (docs/spec/mvp.md, F6; G19, G20):
// - item com Recomendação (Pedido atribuído, G20) e Variante do catálogo (para mostrar Linha e Tom);
// - Pedido do Visitante que pergunta e do grupo `tone`: o Grupo de controle não vê (RF-105);
// - a partir de 5 dias depois de entregue, ou de 10 dias depois do pedido sem data de entregue,
//   até 60 dias depois do pedido (RF-601);
// - Pedido com menos de 2 exibições somando os itens e nenhum fechado (RF-605). Uma exibição dura
//   uma visita (12 h): nela o cartão segue pendente em toda página, mesmo sendo a segunda;
// - sem resposta, ou "ainda não usei" há 7 dias ou mais (RF-605);
// - sem Devolução por tom do item: ela prevalece (RF-702).
import type { AcaoNoAcerto, LinhaPublica, OpcaoDeAcerto, RespostaAcertoPendente, TomPublico } from "@tone/contracts";
import { RESPOSTAS_DE_ACERTO_NO_BANCO } from "@tone/engine";
import type { Sql, Transacao } from "../banco.ts";
import { RETENCAO_DO_PERFIL } from "./dados.ts";
import { correcaoParaBanco, subtomDoBanco } from "./mapeadores.ts";

/** Dias depois de entregue para perguntar (RF-601, G19). */
export const DIAS_APOS_ENTREGUE = 5;
/** Dias depois do pedido para perguntar quando não há data de entregue (RF-601, G19). */
export const DIAS_SEM_ENTREGA = 10;
/** Último dia da janela, contado do pedido (RF-601, G19). */
export const DIAS_DA_JANELA = 60;
/** Exibições por Pedido (RF-605). */
export const MAX_EXIBICOES = 2;
/** "Ainda não usei" pergunta de novo depois disso (RF-605). */
export const DIAS_PARA_REPERGUNTAR = 7;
/** Uma exibição é uma visita: outra `exibida` dentro disso não conta (decisão desta issue). */
export const HORAS_DA_EXIBICAO = 12;

type Pendente = {
  item: string;
  linha: LinhaPublica;
  tom: TomPublico & { subtom: string | null };
  recomendacao: string;
};

/** Sinal da evidência Âncora→Tom por resposta; "ainda não usei" não é evidência. */
const SINAL: Record<OpcaoDeAcerto, 1 | -1 | null> = {
  certo: 1,
  mais_claro: -1,
  mais_escuro: -1,
  subtom_amarelado: -1,
  subtom_rosado: -1,
  subtom_acinzentado: -1,
  ainda_nao_usei: null,
};

const dias = (n: number) => `${n} days`;

export function dadosAcerto(sql: Sql, relogio: () => Date = () => new Date()) {
  /**
   * Itens pendentes do Visitante (ou só `item`), o que está na visita de agora primeiro, depois o
   * Pedido mais antigo (o que sai da janela antes).
   */
  async function pendentes(
    tx: Sql | Transacao,
    p: { lojaId: string; visitante: string; agora: Date; item?: string },
  ): Promise<Pendente[]> {
    const agora = tx`${p.agora}::timestamptz`;
    const naVisita = tx`x.ultima_exibicao > ${agora} - ${`${HORAS_DA_EXIBICAO} hours`}::interval`;
    return tx<Pendente[]>`
      with itens as (
        select i.id as item, i.pedido_id, i.variante_id, i.recomendacao_id, p.criado_em, p.entregue_em,
          a.exibicoes, a.ultima_exibicao, a.resposta, a.respondido_em, a.fechado
        from public.pedidos p
        join public.pedido_itens i on i.loja_id = p.loja_id and i.pedido_id = p.id
        left join public.acertos a on a.pedido_item_id = i.id
        where p.loja_id = ${p.lojaId} and p.visitante_id = ${p.visitante} and p.grupo = 'tone'
          and i.recomendacao_id is not null and i.variante_id is not null
          and p.criado_em > ${agora} - ${dias(DIAS_DA_JANELA)}::interval
      ),
      por_pedido as (
        select pedido_id, sum(coalesce(exibicoes, 0)) as exibicoes, bool_or(coalesce(fechado, false)) as fechado
        from itens group by pedido_id
      )
      select x.item, x.recomendacao_id as recomendacao,
        json_build_object('id', l.id, 'nome', l.nome, 'marca', m.nome) as linha,
        json_build_object('id', t.id, 'codigo', t.codigo, 'nome', t.nome, 'hex', t.hex,
          'swatch_url', t.swatch_url, 'subtom', t.subtom) as tom
      from itens x
      join por_pedido pp on pp.pedido_id = x.pedido_id
      join public.variantes_loja v on v.loja_id = ${p.lojaId} and v.id = x.variante_id
      join public.tons t on t.id = v.tom_id
      join public.linhas l on l.id = t.linha_id
      join public.marcas m on m.id = l.marca_id
      where not pp.fechado
        and ${agora} >= coalesce(
          x.entregue_em + ${dias(DIAS_APOS_ENTREGUE)}::interval,
          x.criado_em + ${dias(DIAS_SEM_ENTREGA)}::interval)
        and (x.resposta is null
          or (x.resposta = 'ainda_nao_usei'
            and x.respondido_em <= ${agora} - ${dias(DIAS_PARA_REPERGUNTAR)}::interval))
        and (pp.exibicoes < ${MAX_EXIBICOES} or coalesce(${naVisita}, false))
        and not exists (select 1 from public.devolucoes d where d.pedido_item_id = x.item)
        ${p.item ? tx`and x.item = ${p.item}` : tx``}
      order by coalesce(${naVisita}, false) desc, x.criado_em, x.item
      limit 1`;
  }

  /** Grava a resposta, corrige o Perfil (se ainda é o da Recomendação) e grava a evidência. */
  async function responder(tx: Transacao, lojaId: string, visitante: string, alvo: Pendente, resposta: OpcaoDeAcerto) {
    const agora = relogio();
    await tx`
      insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao, resposta, respondido_em)
      values (${alvo.item}, ${lojaId}, 1, ${agora}, ${resposta}, ${agora})
      on conflict (pedido_item_id) do update set
        resposta = excluded.resposta, respondido_em = excluded.respondido_em,
        exibicoes = greatest(acertos.exibicoes, 1),
        ultima_exibicao = coalesce(acertos.ultima_exibicao, excluded.ultima_exibicao)`;

    const motor = RESPOSTAS_DE_ACERTO_NO_BANCO[resposta];
    if (motor.tipo !== "ficou_certo" && motor.tipo !== "ainda_nao_usei") {
      // Perfil refeito depois da Recomendação (Âncora ou Quiz novo) não herda a correção da antiga.
      const correcao = correcaoParaBanco(motor, { subtom: subtomDoBanco(alvo.tom.subtom) }, agora);
      await tx`
        update public.perfis
        set correcoes = correcoes || ${tx.json([correcao])}::jsonb,
            expira_em = ${agora}::timestamptz + ${RETENCAO_DO_PERFIL}::interval
        where loja_id = ${lojaId} and visitante_id = ${visitante} and expira_em > ${agora}
          and consentido_em <= (select r.criado_em from public.recomendacoes r
            where r.loja_id = ${lojaId} and r.id = ${alvo.recomendacao})`;
    }

    const sinal = SINAL[resposta];
    if (sinal !== null) {
      // Só Recomendação por Âncora guarda a Âncora (e só com consentimento): é o par Âncora→Tom.
      await tx`
        insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id, em)
        select r.ancora_tom_id, ${alvo.tom.id}, ${sinal}, 'acerto', ${alvo.item}, ${agora}
        from public.recomendacoes r
        where r.loja_id = ${lojaId} and r.id = ${alvo.recomendacao} and r.ancora_tom_id is not null`;
    }
  }

  return {
    /** `GET acerto/pendente`: a Pergunta de acerto pendente do Visitante, ou `null`. */
    async pendente(lojaId: string, visitante: string): Promise<RespostaAcertoPendente | null> {
      const [x] = await pendentes(sql, { lojaId, visitante, agora: relogio() });
      if (!x) return null;
      const { subtom: _subtom, ...tom } = x.tom;
      return { item: x.item, linha: x.linha, tom };
    },

    /** `POST acerto`: `false` quando o item não está pendente para este Visitante. */
    async registrar(lojaId: string, a: AcaoNoAcerto): Promise<boolean> {
      return sql.begin(async (tx) => {
        const agora = relogio();
        const [alvo] = await pendentes(tx, { lojaId, visitante: a.visitante, agora, item: a.item });
        if (!alvo) return false;
        if (a.acao === "respondida") {
          await responder(tx, lojaId, a.visitante, alvo, a.resposta);
        } else if (a.acao === "fechada") {
          await tx`
            insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao, fechado)
            values (${alvo.item}, ${lojaId}, 1, ${agora}, true)
            on conflict (pedido_item_id) do update set fechado = true,
              exibicoes = greatest(acertos.exibicoes, 1),
              ultima_exibicao = coalesce(acertos.ultima_exibicao, excluded.ultima_exibicao)`;
        } else {
          // Na mesma visita (menos de 12 h da anterior), não conta outra exibição.
          await tx`
            insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao)
            values (${alvo.item}, ${lojaId}, 1, ${agora})
            on conflict (pedido_item_id) do update set
              exibicoes = least(acertos.exibicoes + 1, ${MAX_EXIBICOES}), ultima_exibicao = excluded.ultima_exibicao
            where acertos.ultima_exibicao is null
              or acertos.ultima_exibicao <= ${agora}::timestamptz - ${`${HORAS_DA_EXIBICAO} hours`}::interval`;
        }
        return true;
      });
    },
  };
}

export type DadosAcerto = ReturnType<typeof dadosAcerto>;
