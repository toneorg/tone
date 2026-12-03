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
import type { AcaoNoAcerto, OpcaoDeAcerto, RespostaAcertoPendente } from "@tone/contracts";
import { RESPOSTAS_DE_ACERTO_NO_BANCO, type RespostaDeAcerto } from "@tone/engine";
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

/** O item pendente como a resposta mostra, mais o que a resposta da Cliente precisa gravar. */
type Pendente = RespostaAcertoPendente & { subtom: string | null; recomendacao: string };

/**
 * Sinal da evidência Âncora→Tom: +1 "ficou certo", −1 quando o Tom errou (o que também corrige o
 * Perfil), nada em "ainda não usei".
 */
function sinalDa(resposta: RespostaDeAcerto): 1 | -1 | null {
  if (resposta.tipo === "ficou_certo") return 1;
  return resposta.tipo === "ainda_nao_usei" ? null : -1;
}

const dias = (n: number) => `${n} days`;
const DURACAO_DA_EXIBICAO = `${HORAS_DA_EXIBICAO} hours`;

/** Quem pergunta e quando, igual em toda consulta de uma requisição. */
type Quem = { lojaId: string; visitante: string; agora: Date };

export function dadosAcerto(sql: Sql, relogio: () => Date = () => new Date()) {
  /**
   * Itens pendentes do Visitante (ou só `item`), o que está na visita de agora primeiro, depois o
   * Pedido mais antigo (o que sai da janela antes).
   */
  async function pendentes(tx: Sql | Transacao, q: Quem, item?: string): Promise<Pendente[]> {
    const agora = tx`${q.agora}::timestamptz`;
    const naVisita = tx`coalesce(x.ultima_exibicao > ${agora} - ${DURACAO_DA_EXIBICAO}::interval, false)`;
    return tx<Pendente[]>`
      with itens as (
        select i.id as item, i.pedido_id, i.variante_id, i.recomendacao_id, p.criado_em, p.entregue_em,
          a.exibicoes, a.ultima_exibicao, a.resposta, a.respondido_em, a.fechado
        from public.pedidos p
        join public.pedido_itens i on i.loja_id = p.loja_id and i.pedido_id = p.id
        left join public.acertos a on a.pedido_item_id = i.id
        where p.loja_id = ${q.lojaId} and p.visitante_id = ${q.visitante} and p.grupo = 'tone'
          and i.recomendacao_id is not null and i.variante_id is not null
          and p.criado_em > ${agora} - ${dias(DIAS_DA_JANELA)}::interval
      ),
      por_pedido as (
        select pedido_id, sum(coalesce(exibicoes, 0)) as exibicoes, bool_or(coalesce(fechado, false)) as fechado
        from itens group by pedido_id
      )
      select x.item, x.recomendacao_id as recomendacao, t.subtom,
        json_build_object('id', l.id, 'nome', l.nome, 'marca', m.nome) as linha,
        json_build_object('id', t.id, 'codigo', t.codigo, 'nome', t.nome, 'hex', t.hex,
          'swatch_url', t.swatch_url) as tom
      from itens x
      join por_pedido pp on pp.pedido_id = x.pedido_id
      join public.variantes_loja v on v.loja_id = ${q.lojaId} and v.id = x.variante_id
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
        and (pp.exibicoes < ${MAX_EXIBICOES} or ${naVisita})
        and not exists (select 1 from public.devolucoes d where d.pedido_item_id = x.item)
        ${item ? tx`and x.item = ${item}` : tx``}
      order by ${naVisita} desc, x.criado_em, x.item
      limit 1`;
  }

  /**
   * Fechar ou responder: grava no `acertos` do item e conta como exibido ao menos uma vez (o loader
   * pode não ter mandado `exibida`).
   */
  async function gravarComExibicao(
    tx: Transacao,
    q: Quem,
    item: string,
    mudanca: { fechado: true } | { resposta: OpcaoDeAcerto },
  ) {
    const fechado = "fechado" in mudanca;
    const resposta = "resposta" in mudanca ? mudanca.resposta : null;
    await tx`
      insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao, fechado, resposta, respondido_em)
      values (${item}, ${q.lojaId}, 1, ${q.agora}, ${fechado}, ${resposta}, ${resposta ? q.agora : null})
      on conflict (pedido_item_id) do update set
        fechado = acertos.fechado or excluded.fechado,
        resposta = coalesce(excluded.resposta, acertos.resposta),
        respondido_em = coalesce(excluded.respondido_em, acertos.respondido_em),
        exibicoes = greatest(acertos.exibicoes, 1),
        ultima_exibicao = coalesce(acertos.ultima_exibicao, excluded.ultima_exibicao)`;
  }

  /** Conta uma exibição; na mesma visita (menos de 12 h da anterior), não conta outra. */
  async function exibir(tx: Transacao, q: Quem, item: string) {
    await tx`
      insert into public.acertos (pedido_item_id, loja_id, exibicoes, ultima_exibicao)
      values (${item}, ${q.lojaId}, 1, ${q.agora})
      on conflict (pedido_item_id) do update set
        exibicoes = least(acertos.exibicoes + 1, ${MAX_EXIBICOES}), ultima_exibicao = excluded.ultima_exibicao
      where acertos.ultima_exibicao is null
        or acertos.ultima_exibicao <= ${q.agora}::timestamptz - ${DURACAO_DA_EXIBICAO}::interval`;
  }

  /** Grava a resposta, corrige o Perfil (se ainda é o da Recomendação) e grava a evidência. */
  async function responder(tx: Transacao, q: Quem, alvo: Pendente, opcao: OpcaoDeAcerto) {
    await gravarComExibicao(tx, q, alvo.item, { resposta: opcao });
    const resposta = RESPOSTAS_DE_ACERTO_NO_BANCO[opcao];
    const sinal = sinalDa(resposta);
    if (sinal === null) return;

    if (sinal === -1) {
      // Perfil refeito depois da Recomendação (Âncora ou Quiz novo) não herda a correção da antiga.
      const correcao = correcaoParaBanco(resposta, { subtom: subtomDoBanco(alvo.subtom) }, q.agora);
      await tx`
        update public.perfis
        set correcoes = correcoes || ${tx.json([correcao])}::jsonb,
            expira_em = ${q.agora}::timestamptz + ${RETENCAO_DO_PERFIL}::interval
        where loja_id = ${q.lojaId} and visitante_id = ${q.visitante} and expira_em > ${q.agora}
          and consentido_em <= (select r.criado_em from public.recomendacoes r
            where r.loja_id = ${q.lojaId} and r.id = ${alvo.recomendacao})`;
    }
    // Só Recomendação por Âncora guarda a Âncora (e só com consentimento): é o par Âncora→Tom.
    await tx`
      insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id, em)
      select r.ancora_tom_id, ${alvo.tom.id}, ${sinal}, 'acerto', ${alvo.item}, ${q.agora}
      from public.recomendacoes r
      where r.loja_id = ${q.lojaId} and r.id = ${alvo.recomendacao} and r.ancora_tom_id is not null`;
  }

  return {
    /** `GET acerto/pendente`: a Pergunta de acerto pendente do Visitante, ou `null`. */
    async pendente(lojaId: string, visitante: string): Promise<RespostaAcertoPendente | null> {
      const [x] = await pendentes(sql, { lojaId, visitante, agora: relogio() });
      return x ? { item: x.item, linha: x.linha, tom: x.tom } : null;
    },

    /** `POST acerto`: `false` quando o item não está pendente para este Visitante. */
    async registrar(lojaId: string, a: AcaoNoAcerto): Promise<boolean> {
      return sql.begin(async (tx) => {
        const q: Quem = { lojaId, visitante: a.visitante, agora: relogio() };
        const [alvo] = await pendentes(tx, q, a.item);
        if (!alvo) return false;
        switch (a.acao) {
          case "exibida":
            await exibir(tx, q, alvo.item);
            break;
          case "fechada":
            await gravarComExibicao(tx, q, alvo.item, { fechado: true });
            break;
          case "respondida":
            await responder(tx, q, alvo, a.resposta);
            break;
          default:
            a satisfies never;
        }
        return true;
      });
    },
  };
}

export type DadosAcerto = ReturnType<typeof dadosAcerto>;
