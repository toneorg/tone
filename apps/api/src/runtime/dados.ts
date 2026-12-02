// Camada de dados do runtime público: as consultas e escritas das rotas de produto, âncoras,
// Recomendação, Perfil, eventos e pedidos. A API conecta como dona das tabelas (ignora RLS), por isso
// toda consulta filtra pela Loja da requisição. A tradução para o motor fica em mapeadores.ts.
import type {
  LinhaPublica,
  RespostaAncoras,
  RespostaProduto,
  RespostasDoQuiz,
  TipoDeEvento,
  TomPublico,
} from "@tone/contracts";
import { type Ancora, type Grupo, type Linha, sortearGrupo } from "@tone/engine";
import type { Sql, Transacao } from "../banco.ts";
import type { LojaPublica } from "../lojas/repositorio.ts";
import { linhaDoBanco, type RecomendacaoNoBanco, type TomDoBanco, tomDoBanco, tomPublico } from "./mapeadores.ts";

/** Retenção do Perfil desde o último uso (RF-402, G26). */
export const RETENCAO_DO_PERFIL = "180 days";

/**
 * Janela em que um Pedido conta como atribuído à Recomendação do mesmo Visitante (script, RF-502).
 * Valor inicial, a confirmar com a 1ª Loja.
 */
export const JANELA_DE_ATRIBUICAO = "30 days";

/** Dia e mês da Recomendação cobrada no fuso das Lojas (mesmo do índice `recomendacoes_cobrada_por_dia_key`). */
const FUSO = "America/Sao_Paulo";

/** Linhas da busca de Âncoras por resposta. */
const MAX_LINHAS_NA_BUSCA = 10;

type VarianteDoBanco = { id: string; sku: string | null; em_estoque: boolean };
type TomComVariantes = TomDoBanco & { variantes: VarianteDoBanco[] };
type LinhaDoBanco = LinhaPublica & { handle: string | null; tons: TomComVariantes[] };

/** Tom pronto para a resposta: o que se mostra, a Variante para o carrinho e o estoque (RF-305). */
export type TomNaLoja = TomPublico & { variante: { id: string; sku: string | null } | null; em_estoque: boolean };

/** Uma Linha da Loja com o que o motor usa e o que a resposta mostra. */
export type LinhaDaLoja = {
  publica: LinhaPublica & { handle: string | null };
  motor: Linha;
  tons: Map<string, TomNaLoja>;
};

/** Âncora válida: da Biblioteca de âncoras ou da Loja, ativa e com Cor de referência. */
export type AncoraNaLoja = { motor: Ancora; linha: LinhaPublica; tom: TomPublico };

export type PerfilSalvo = {
  visitanteId: string;
  ancoraTomId: string | null;
  quiz: RespostasDoQuiz | null;
  correcoes: unknown;
};

export type NovaRecomendacao = RecomendacaoNoBanco & {
  visitante: string;
  cliente?: string;
  linha: string;
  /** Tom citado como Âncora; só com consentimento (RF-201). */
  ancoraTomId: string | null;
  /** Tom principal sem estoque: registra a ruptura (RF-305). */
  ruptura: boolean;
  /** O que fazer com o Perfil: gravar a entrada nova, só renovar, ou nada (sem consentimento). */
  perfil:
    | { acao: "gravar"; ancoraTomId: string | null; quiz: RespostasDoQuiz | null }
    | { acao: "renovar"; visitante: string }
    | { acao: "nada" };
};

export type ItemDoPedido = { variante?: string; sku?: string; qtd: number; preco: number };

const colunasDoTom = (sql: Sql) => sql`
  'id', t.id, 'codigo', t.codigo, 'nome', t.nome, 'posicao', t.posicao,
  'profundidade', t.profundidade::float8, 'subtom', t.subtom,
  'lab_l', t.lab_l, 'lab_a', t.lab_a, 'lab_b', t.lab_b, 'hex', t.hex,
  'cor_origem', t.cor_origem, 'cor_confianca', t.cor_confianca::float8, 'swatch_url', t.swatch_url`;

/** Tira acento e caixa, como `normalizar` no SQL, para a busca de Âncoras. */
const normalizarBusca = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const COM_ACENTO = "áàâãäåéèêëíìîïóòôõöúùûüçñ";
const SEM_ACENTO = "aaaaaaeeeeiiiiooooouuuucn";

function tomNaLoja(t: TomComVariantes): TomNaLoja {
  // As Variantes vêm em estoque primeiro: a primeira é a que vai para o carrinho.
  const [variante] = t.variantes;
  return {
    ...tomPublico(t),
    variante: variante ? { id: variante.id, sku: variante.sku } : null,
    em_estoque: t.variantes.some((v) => v.em_estoque),
  };
}

function linhaDaLoja(l: LinhaDoBanco): LinhaDaLoja {
  return {
    publica: { id: l.id, nome: l.nome, marca: l.marca, handle: l.handle },
    motor: linhaDoBanco(l, l.tons),
    tons: new Map(l.tons.map((t) => [t.id, tomNaLoja(t)])),
  };
}

/** Renova a retenção do Perfil a cada uso (RF-402). */
const renovar = (sql: Sql | Transacao, lojaId: string, visitante: string) => sql`
  update public.perfis set expira_em = now() + ${RETENCAO_DO_PERFIL}::interval
  where loja_id = ${lojaId} and visitante_id = ${visitante}`;

/**
 * Grupo guardado do Visitante; na primeira vez, o sorteio (ADR 0006) com o % atual da Loja. O
 * grupo gravado nunca muda (mudar o `controle_pct` só vale para Visitantes novos): é a fonte única
 * que o loader lê em `GET visitante`.
 */
async function garantirVisitante(
  sql: Sql | Transacao,
  loja: LojaPublica,
  visitante: string,
  cliente?: string,
): Promise<Grupo> {
  const [v] = await sql<{ grupo: Grupo }[]>`
    insert into public.visitantes (loja_id, id, grupo, cliente_externo_id)
    values (${loja.id}, ${visitante}, ${sortearGrupo(visitante, loja.id, loja.controlePct)}, ${cliente ?? null})
    on conflict (loja_id, id) do update
      set visto_em = now(), cliente_externo_id = coalesce(visitantes.cliente_externo_id, excluded.cliente_externo_id)
    returning grupo`;
  if (!v) throw new Error("visitante_nao_gravado");
  return v.grupo;
}

/**
 * `from` + `where` do produto da Loja mapeado para uma Linha ativa (aliases `p` e `l`), por `handle`
 * ou id externo. Usado por `produto` e `linhaDoProduto`, para a regra do mapeamento ficar num lugar.
 */
const produtoMapeado = (sql: Sql, lojaId: string, busca: { handle?: string; id?: string }) => sql`
  from public.produtos_loja p
  join public.linhas l on l.id = p.linha_id and l.loja_id = p.loja_id and l.ativa
  where p.loja_id = ${lojaId}
    and ${busca.handle ? sql`p.handle = ${busca.handle}` : sql`p.externo_id = ${busca.id ?? ""}`}`;

export function dadosRuntime(sql: Sql) {
  /** Linhas ativas da Loja com os Tons e as Variantes de cada Tom (em estoque primeiro). */
  async function linhasDaLoja(lojaId: string, filtro: { linha?: string; exceto?: string }): Promise<LinhaDaLoja[]> {
    const linhas = await sql<LinhaDoBanco[]>`
      select l.id, l.nome, m.nome as marca,
        (select p.handle from public.produtos_loja p
          where p.loja_id = l.loja_id and p.linha_id = l.id and p.handle is not null
          order by p.criado_em limit 1) as handle,
        coalesce((
          select json_agg(json_build_object(${colunasDoTom(sql)},
            'variantes', coalesce((
              select json_agg(json_build_object('id', v.externo_id, 'sku', v.sku, 'em_estoque', v.em_estoque)
                order by v.em_estoque desc, v.externo_id)
              from public.variantes_loja v where v.loja_id = l.loja_id and v.tom_id = t.id), '[]'))
            order by t.posicao, t.codigo)
          from public.tons t where t.linha_id = l.id), '[]') as tons
      from public.linhas l join public.marcas m on m.id = l.marca_id
      where l.loja_id = ${lojaId} and l.ativa
        ${filtro.linha ? sql`and l.id = ${filtro.linha}` : sql``}
        ${filtro.exceto ? sql`and l.id <> ${filtro.exceto}` : sql``}
      order by l.nome, l.id`;
    return linhas.map(linhaDaLoja);
  }

  return {
    linhasDaLoja,

    /** Linha ativa da Loja, ou `null`. */
    async linhaDaLoja(lojaId: string, linhaId: string): Promise<LinhaDaLoja | null> {
      const [linha] = await linhasDaLoja(lojaId, { linha: linhaId });
      return linha ?? null;
    },

    /** Produto mapeado para uma Linha ativa, com as Variantes deste produto em cada Tom (RF-103). */
    async produto(lojaId: string, busca: { handle?: string; id?: string }): Promise<RespostaProduto | null> {
      const [produto] = await sql<(LinhaPublica & { tons: RespostaProduto["tons"] })[]>`
        select l.id, l.nome, (select m.nome from public.marcas m where m.id = l.marca_id) as marca,
          coalesce((
            select json_agg(json_build_object(
              'id', t.id, 'codigo', t.codigo, 'nome', t.nome, 'hex', t.hex, 'swatch_url', t.swatch_url,
              'variantes', coalesce((
                select json_agg(json_build_object('id', v.externo_id, 'sku', v.sku, 'em_estoque', v.em_estoque)
                  order by v.externo_id)
                from public.variantes_loja v
                where v.loja_id = p.loja_id and v.produto_id = p.id and v.tom_id = t.id), '[]'))
              order by t.posicao, t.codigo)
            from public.tons t where t.linha_id = l.id), '[]') as tons
        ${produtoMapeado(sql, lojaId, busca)}
        limit 1`;
      if (!produto) return null;
      const { tons, ...linha } = produto;
      return { linha, tons };
    },

    /** Id da Linha ativa mapeada para o produto, ou `null` (o `produto` sem os Tons). */
    async linhaDoProduto(lojaId: string, busca: { handle?: string; id?: string }): Promise<string | null> {
      const [p] = await sql<{ linha: string }[]>`select l.id as linha ${produtoMapeado(sql, lojaId, busca)} limit 1`;
      return p?.linha ?? null;
    },

    /** Grupo gravado do Visitante; na primeira vez, sorteia e grava (ADR 0006). */
    grupoDoVisitante(loja: LojaPublica, visitante: string): Promise<Grupo> {
      return garantirVisitante(sql, loja, visitante);
    },

    /**
     * Busca de Âncora (RF-202): Linhas ativas da Biblioteca de âncoras e da própria Loja cuja marca +
     * nome contém todas as palavras de `q`, sem acento nem caixa. Só Tons com Cor de referência.
     */
    async ancoras(lojaId: string, q: string): Promise<RespostaAncoras> {
      const palavras = normalizarBusca(q)
        .split(/\s+/)
        .filter(Boolean)
        .map((p) => `%${p.replace(/[\\%_]/g, "\\$&")}%`);
      const linhas = await sql<RespostaAncoras["linhas"]>`
        select l.id, l.nome, m.nome as marca,
          coalesce((
            select json_agg(json_build_object(
              'id', t.id, 'codigo', t.codigo, 'nome', t.nome, 'hex', t.hex, 'swatch_url', t.swatch_url)
              order by t.posicao, t.codigo)
            from public.tons t where t.linha_id = l.id and t.lab_l is not null), '[]') as tons
        from public.linhas l join public.marcas m on m.id = l.marca_id
        where l.ativa and (l.loja_id is null or l.loja_id = ${lojaId})
          and (
            select bool_and(translate(lower(m.nome || ' ' || l.nome), ${COM_ACENTO}, ${SEM_ACENTO}) like p)
            from unnest(${palavras}::text[]) as p
          )
          and exists (select 1 from public.tons t where t.linha_id = l.id and t.lab_l is not null)
        order by (l.loja_id is null), m.nome, l.nome
        limit ${MAX_LINHAS_NA_BUSCA}`;
      return { linhas: [...linhas] };
    },

    /** Tom que a Cliente pode citar como Âncora nesta Loja, ou `null`. */
    async ancora(lojaId: string, tomId: string): Promise<AncoraNaLoja | null> {
      const [a] = await sql<(LinhaPublica & { tom: TomDoBanco })[]>`
        select l.id, l.nome, m.nome as marca, json_build_object(${colunasDoTom(sql)}) as tom
        from public.tons t
        join public.linhas l on l.id = t.linha_id and l.ativa and (l.loja_id is null or l.loja_id = ${lojaId})
        join public.marcas m on m.id = l.marca_id
        where t.id = ${tomId}`;
      const tom = a && tomDoBanco(a.tom);
      if (!a || !tom) return null;
      return {
        motor: { nomeDaLinha: `${a.marca} ${a.nome}`, tom },
        linha: { id: a.id, nome: a.nome, marca: a.marca },
        tom: tomPublico(a.tom),
      };
    },

    /**
     * Perfil em vigor do Visitante. Perfil vencido não conta, mesmo antes do job de retenção apagar.
     * Achar pela cliente logada (RF-401) espera um id de cliente assinado pela Loja: o id cru é
     * adivinhável e abriria o Perfil de outra pessoa.
     */
    async perfil(lojaId: string, visitante: string): Promise<PerfilSalvo | null> {
      const [p] = await sql<PerfilSalvo[]>`
        select visitante_id as "visitanteId", ancora_tom_id as "ancoraTomId", quiz, correcoes
        from public.perfis
        where loja_id = ${lojaId} and visitante_id = ${visitante} and expira_em > now()`;
      return p ?? null;
    },

    /** Uso do Perfil: renova a retenção de 180 dias (RF-402). */
    async renovarPerfil(lojaId: string, visitante: string): Promise<void> {
      await renovar(sql, lojaId, visitante);
    },

    /**
     * Grava a Recomendação, o Perfil (com consentimento), a Recomendação cobrada (uma por Linha por
     * Visitante por dia, RF-307), o uso do mês e a ruptura, numa transação.
     */
    async registrarRecomendacao(loja: LojaPublica, r: NovaRecomendacao): Promise<{ id: string; cobrada: boolean }> {
      return sql.begin(async (tx) => {
        await garantirVisitante(tx, loja, r.visitante, r.cliente);
        if (r.perfil.acao === "gravar") {
          // Entrada nova é "refazer": as correções da Âncora ou do Quiz antigo não valem mais.
          await tx`
            insert into public.perfis (loja_id, visitante_id, consentido_em, ancora_tom_id, quiz)
            values (${loja.id}, ${r.visitante}, now(), ${r.perfil.ancoraTomId},
              ${r.perfil.quiz ? tx.json(r.perfil.quiz) : null})
            on conflict (loja_id, visitante_id) do update
              set consentido_em = excluded.consentido_em, ancora_tom_id = excluded.ancora_tom_id,
                  quiz = excluded.quiz, correcoes = '[]', expira_em = now() + ${RETENCAO_DO_PERFIL}::interval`;
        } else if (r.perfil.acao === "renovar") {
          await renovar(tx, loja.id, r.perfil.visitante);
        }

        const inserir = (cobrar: boolean) => tx<{ id: string; cobrada: boolean }[]>`
          insert into public.recomendacoes
            (loja_id, visitante_id, linha_id, entrada, ancora_tom_id, tom_id, alternativas, confianca, sem_tom, cobrada)
          select ${loja.id}, ${r.visitante}, ${r.linha}, ${r.entrada}, ${r.ancoraTomId}, ${r.tom_id},
            ${r.alternativas}::uuid[], ${r.confianca}, ${r.sem_tom},
            ${cobrar} and not exists (
              select 1 from public.recomendacoes c
              where c.loja_id = ${loja.id} and c.visitante_id = ${r.visitante} and c.linha_id = ${r.linha}
                and c.cobrada and (c.criado_em at time zone ${FUSO})::date = (now() at time zone ${FUSO})::date)
          returning id, cobrada`;
        // Duas Recomendações da mesma Linha ao mesmo tempo: a segunda perde a corrida no índice único
        // e fica sem cobrança.
        const [rec] = await tx
          .savepoint(() => inserir(true))
          .catch((e: { code?: string }) => {
            if (e.code === "23505") return inserir(false);
            throw e;
          });
        if (!rec) throw new Error("recomendacao_nao_gravada");

        if (rec.cobrada) {
          await tx`
            insert into public.uso_mensal (loja_id, mes, recomendacoes_cobradas)
            values (${loja.id}, date_trunc('month', now() at time zone ${FUSO})::date, 1)
            on conflict (loja_id, mes) do update set recomendacoes_cobradas = uso_mensal.recomendacoes_cobradas + 1`;
        }
        if (r.ruptura) {
          await tx`
            insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id, recomendacao_id)
            select loja_id, id, grupo, 'ruptura', ${r.linha}, ${rec.id}
            from public.visitantes where loja_id = ${loja.id} and id = ${r.visitante}`;
        }
        return rec;
      });
    },

    /**
     * "Apagar meus dados" (RF-404): apaga o Visitante, o que leva junto Perfil, Recomendações e eventos. Os Pedidos ficam, sem Visitante, sem cliente e
     * sem atribuição: contam só no grupo, para o Uplift (decisão padrão desta issue). O contador da
     * Faixa (`uso_mensal`) não muda.
     */
    async apagarPerfil(lojaId: string, visitante: string): Promise<number> {
      return sql.begin(async (tx) => {
        await tx`
          update public.pedidos set cliente_externo_id = null
          where loja_id = ${lojaId} and visitante_id = ${visitante} and cliente_externo_id is not null`;
        const apagados = await tx`delete from public.visitantes where loja_id = ${lojaId} and id = ${visitante}`;
        return apagados.count;
      });
    },

    /** Eventos do loader e do Widget com o grupo do Visitante; Linha ou Recomendação de fora viram nulas. */
    async registrarEventos(
      loja: LojaPublica,
      visitante: string,
      eventos: { tipo: TipoDeEvento; linha?: string; recomendacao?: string }[],
    ): Promise<number> {
      return sql.begin(async (tx) => {
        const grupo = await garantirVisitante(tx, loja, visitante);
        const linhas = eventos.map((e) => ({
          tipo: e.tipo,
          linha: e.linha ?? null,
          recomendacao: e.recomendacao ?? null,
        }));
        const r = await tx`
          insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id, recomendacao_id)
          select ${loja.id}, ${visitante}, ${grupo}, e.tipo, l.id, rec.id
          from rows from (jsonb_to_recordset(${tx.json(linhas)}::jsonb) as (tipo text, linha uuid, recomendacao uuid))
            with ordinality as e(tipo, linha, recomendacao, n)
          left join public.linhas l on l.id = e.linha and l.loja_id = ${loja.id}
          left join public.recomendacoes rec
            on rec.id = e.recomendacao and rec.loja_id = ${loja.id} and rec.visitante_id = ${visitante}
          order by e.n`;
        return r.count;
      });
    },

    /**
     * Pedido do script (`tone.ordered`, RF-502, RF-503): grava com o grupo do Visitante e marca como
     * atribuído o item cuja Variante é de um Tom recomendado a ele (Tom ou alternativa) nos últimos
     * 30 dias. O mesmo `pedido` de novo não duplica nada.
     */
    async registrarPedido(
      loja: LojaPublica,
      p: { visitante: string; cliente?: string; pedido: string; itens: ItemDoPedido[]; moeda: string; total?: number },
    ): Promise<{ id: string; novo: boolean; atribuidos: number }> {
      return sql.begin(async (tx) => {
        const grupo = await garantirVisitante(tx, loja, p.visitante, p.cliente);
        const total = p.total ?? Math.round(p.itens.reduce((s, i) => s + i.qtd * i.preco, 0) * 100) / 100;
        const [novo] = await tx<{ id: string }[]>`
          insert into public.pedidos (loja_id, externo_id, origem, visitante_id, cliente_externo_id, grupo, total, moeda)
          values (${loja.id}, ${p.pedido}, 'script', ${p.visitante}, ${p.cliente ?? null}, ${grupo}, ${total}, ${p.moeda})
          on conflict (loja_id, externo_id) do nothing
          returning id`;
        if (!novo) {
          const [existente] = await tx<{ id: string; atribuidos: number }[]>`
            select p.id, (select count(*)::int from public.pedido_itens i
              where i.loja_id = p.loja_id and i.pedido_id = p.id and i.recomendacao_id is not null) as atribuidos
            from public.pedidos p where p.loja_id = ${loja.id} and p.externo_id = ${p.pedido}`;
          if (!existente) throw new Error("pedido_sumiu");
          return { ...existente, novo: false };
        }
        const itens = p.itens.map((i) => ({
          variante: i.variante ?? null,
          sku: i.sku ?? null,
          qtd: i.qtd,
          preco: i.preco,
        }));
        const gravados = await tx<{ recomendacao_id: string | null }[]>`
          insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
          select ${loja.id}, ${novo.id}, coalesce(v.externo_id, i.variante, i.sku), v.id, i.qtd, i.preco,
            (select r.id from public.recomendacoes r
              where r.loja_id = ${loja.id} and r.visitante_id = ${p.visitante} and not r.sem_tom
                and r.criado_em > now() - ${JANELA_DE_ATRIBUICAO}::interval
                and (r.tom_id = v.tom_id or v.tom_id = any (r.alternativas))
              order by r.criado_em desc limit 1)
          from jsonb_to_recordset(${tx.json(itens)}::jsonb) as i(variante text, sku text, qtd int, preco numeric)
          left join lateral (
            select x.id, x.externo_id, x.tom_id from public.variantes_loja x
            where x.loja_id = ${loja.id}
              and (x.externo_id = i.variante or (i.variante is null and x.sku = i.sku))
            order by x.externo_id limit 1
          ) v on true
          returning recomendacao_id`;
        return { id: novo.id, novo: true, atribuidos: gravados.filter((g) => g.recomendacao_id).length };
      });
    },

    /**
     * Retenção (RF-402): apaga os Perfis sem uso há 180 dias e tira a Âncora citada das Recomendações
     * mais velhas que isso (ela é dado do Perfil). Devolve quantos Perfis saíram.
     */
    async apagarPerfisVencidos(): Promise<number> {
      return sql.begin(async (tx) => {
        const r = await tx`delete from public.perfis where expira_em <= now()`;
        await tx`
          update public.recomendacoes set ancora_tom_id = null
          where ancora_tom_id is not null and criado_em < now() - ${RETENCAO_DO_PERFIL}::interval`;
        return r.count;
      });
    },
  };
}

export type DadosRuntime = ReturnType<typeof dadosRuntime>;
