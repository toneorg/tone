// Curadoria de cor e Biblioteca de âncoras no painel do Admin tone (RF-903, RF-904, issue #32): ler
// as Linhas (de uma Loja ou da Biblioteca) com os Tons e os alertas, gravar o que o Admin tone decide
// num Tom e ligar ou desligar uma Linha da Biblioteca.
//
// A API conecta como dona das tabelas (o Admin tone escreve em qualquer Linha, a mesma regra do RLS).
// A Recomendação lê os Tons do banco a cada pedido (`runtime/dados.ts`), sem cache: o Tom gravado
// aqui já vale para a Recomendação seguinte, sem deploy.
import { foraDaOrdem, TOLERANCIA_L } from "@tone/catalog/servidor";
import type {
  AlertaDoTom,
  CorDaCuradoria,
  CorpoTomDaCuradoria,
  LinhaDaCuradoria,
  RespostaLinhaDaCuradoria,
  RespostaLinhasDaCuradoria,
  ResumoDaLinhaNaCuradoria,
  TomDaCuradoria,
} from "@tone/contracts";
import { hexParaLab, labParaHex } from "@tone/engine";
import type { Sql } from "../banco.ts";
import { tomComCor } from "../lojas/cor.ts";

export type RepositorioCuradoria = {
  /** Linhas da Loja (`loja` = id) ou, com `null`, da Biblioteca de âncoras. */
  linhas(loja: string | null): Promise<RespostaLinhasDaCuradoria>;
  /** A Linha com os Tons e os alertas; `null` se não existe. */
  linha(id: string): Promise<RespostaLinhaDaCuradoria | null>;
  /**
   * Grava o Tom; devolve o id da Linha dele, `null` se o Tom não existe, ou `sem_cor` se tirar a cor
   * deixaria uma Linha ligada sem nenhum Tom com cor (ela seguiria no Widget sem servir).
   */
  salvarTom(id: string, corpo: CorpoTomDaCuradoria): Promise<string | "sem_cor" | null>;
  /**
   * Liga ou desliga uma Linha da Biblioteca. `null`: não existe ou é de uma Loja (essa é do
   * catálogo da Loja); `sem_cor`: ligar sem nenhum Tom com Cor de referência (não serviria de Âncora).
   */
  ativarDaBiblioteca(id: string, ativa: boolean): Promise<"ok" | "sem_cor" | null>;
};

type TomDoBanco = {
  id: string;
  linha_id: string;
  codigo: string;
  nome: string | null;
  ean: string | null;
  posicao: number;
  profundidade: number | null;
  subtom: TomDaCuradoria["subtom"];
  lab_l: number | null;
  lab_a: number | null;
  lab_b: number | null;
  hex: string | null;
  cor_origem: CorDaCuradoria["origem"] | null;
  cor_confianca: number | null;
  swatch_url: string | null;
  variantes: number;
};

/**
 * Tom "com cor" é Tom com Lab (as restrições do banco garantem Lab inteiro e origem junto), a mesma
 * regra de `tomComCor` (`lojas/cor.ts`). Sem hex guardado, ele sai do Lab.
 */
function corDoBanco(t: TomDoBanco): CorDaCuradoria | null {
  if (t.lab_l === null || t.lab_a === null || t.lab_b === null || !t.cor_origem) return null;
  const lab = { l: t.lab_l, a: t.lab_a, b: t.lab_b };
  return {
    hex: t.hex ?? labParaHex(lab),
    lab,
    origem: t.cor_origem,
    confianca: t.cor_confianca ?? 0,
  };
}

/**
 * Os Tons de uma Linha com os alertas. O de L* compara só os Tons com Profundidade e Cor de
 * referência (`foraDaOrdem`, a mesma conferência da importação).
 */
export function tonsComAlertas(tons: TomDoBanco[]): TomDaCuradoria[] {
  const comCor = tons.map((t) => ({ t, cor: corDoBanco(t) }));
  const fora = foraDaOrdem(
    comCor.flatMap(({ t, cor }) =>
      t.profundidade !== null && cor ? [{ codigo: t.id, profundidade: t.profundidade, l: cor.lab.l }] : [],
    ),
    TOLERANCIA_L,
  );
  return comCor.map(({ t, cor }) => {
    const alertas: AlertaDoTom[] = [];
    if (!cor) alertas.push("sem_cor");
    if (t.profundidade === null) alertas.push("sem_profundidade");
    if (t.subtom === null) alertas.push("sem_subtom");
    if (fora.has(t.id)) alertas.push("l_fora_da_ordem");
    return {
      id: t.id,
      codigo: t.codigo,
      nome: t.nome,
      ean: t.ean,
      posicao: t.posicao,
      profundidade: t.profundidade,
      subtom: t.subtom,
      cor,
      swatch_url: t.swatch_url,
      variantes: t.variantes,
      alertas,
    };
  });
}

const comparar = new Intl.Collator("pt-BR").compare;

export function repositorioCuradoria(sql: Sql): RepositorioCuradoria {
  /** Os Tons das Linhas, na ordem de cada uma, com as Variantes da Loja mapeadas para cada Tom. */
  const tonsDas = (linhas: string[]) => sql<TomDoBanco[]>`
    select t.id, t.linha_id, t.codigo, t.nome, t.ean, t.posicao, t.profundidade::float8 as profundidade,
      t.subtom, t.lab_l, t.lab_a, t.lab_b, t.hex, t.cor_origem, t.cor_confianca::float8 as cor_confianca,
      t.swatch_url, (select count(*) from public.variantes_loja v where v.tom_id = t.id)::int as variantes
    from public.tons t
    where t.linha_id = any(${linhas}::uuid[])
    order by t.posicao, t.codigo`;

  return {
    async linhas(loja) {
      const linhas = await sql<Omit<ResumoDaLinhaNaCuradoria, "tons" | "sem_cor" | "com_alerta">[]>`
        select l.id, m.nome as marca, l.nome, l.ativa
        from public.linhas l join public.marcas m on m.id = l.marca_id
        where l.loja_id is not distinct from ${loja}::uuid`;
      const tons = await tonsDas(linhas.map((l) => l.id));
      const porLinha = new Map<string, TomDoBanco[]>();
      for (const t of tons) {
        const daLinha = porLinha.get(t.linha_id);
        if (daLinha) daLinha.push(t);
        else porLinha.set(t.linha_id, [t]);
      }
      const resumos = linhas.map((l): ResumoDaLinhaNaCuradoria => {
        const daLinha = tonsComAlertas(porLinha.get(l.id) ?? []);
        return {
          ...l,
          tons: daLinha.length,
          sem_cor: daLinha.filter((t) => t.cor === null).length,
          com_alerta: daLinha.filter((t) => t.alertas.length > 0).length,
        };
      });
      resumos.sort((a, b) => comparar(a.marca, b.marca) || comparar(a.nome, b.nome));
      return { linhas: resumos };
    },

    async linha(id) {
      const [linha] = await sql<
        (Omit<LinhaDaCuradoria, "loja"> & { loja_slug: string | null; loja_nome: string | null })[]
      >`
        select l.id, m.nome as marca, l.nome, l.ativa, lj.slug as loja_slug, lj.nome as loja_nome
        from public.linhas l
        join public.marcas m on m.id = l.marca_id
        left join public.lojas lj on lj.id = l.loja_id
        where l.id = ${id}`;
      if (!linha) return null;
      const { loja_slug, loja_nome, ...dados } = linha;
      return {
        linha: { ...dados, loja: loja_slug && loja_nome ? { slug: loja_slug, nome: loja_nome } : null },
        tons: tonsComAlertas([...(await tonsDas([id]))]),
      };
    },

    async salvarTom(id, corpo) {
      return sql.begin(async (tx) => {
        const [atual] = await tx<
          { linha_id: string; hex: string | null; lab_l: number | null; lab_a: number | null; lab_b: number | null }[]
        >`
          select linha_id, hex, lab_l, lab_a, lab_b from public.tons where id = ${id} for update`;
        if (!atual) return null;
        const { cor } = corpo;
        if (cor === null && atual.lab_l !== null) {
          // Trava a Linha: dois Admins tirando a cor de Tons diferentes não a deixam sem nenhum.
          const [linha] = await tx<{ ativa: boolean; outros_com_cor: boolean }[]>`
            select l.ativa, exists (
              select 1 from public.tons t where t.linha_id = l.id and t.id <> ${id} and ${tomComCor(tx)}
            ) as outros_com_cor
            from public.linhas l where l.id = ${atual.linha_id} for update`;
          if (linha?.ativa && !linha.outros_com_cor) return "sem_cor";
        }
        // Mesmo hex: fica o Lab guardado (a mediana do swatch, mais fina que o hex arredondado).
        const mesmoHex = cor !== null && cor.hex === atual.hex && atual.lab_l !== null;
        const lab =
          cor === null ? null : mesmoHex ? { l: atual.lab_l, a: atual.lab_a, b: atual.lab_b } : hexParaLab(cor.hex);
        await tx`
          update public.tons set
            nome = ${corpo.nome || null},
            ean = ${corpo.ean},
            profundidade = ${corpo.profundidade},
            subtom = ${corpo.subtom},
            lab_l = ${lab?.l ?? null}, lab_a = ${lab?.a ?? null}, lab_b = ${lab?.b ?? null},
            hex = ${cor?.hex ?? null},
            cor_origem = ${cor?.origem ?? null},
            cor_confianca = ${cor?.confianca ?? null},
            swatch_url = ${corpo.swatch_url}
          where id = ${id}`;
        return atual.linha_id;
      });
    },

    async ativarDaBiblioteca(id, ativa) {
      // Um comando só: conferir a cor e ligar não se separam.
      const [linha] = await sql<{ mudou: boolean }[]>`
        with alvo as (select id from public.linhas where id = ${id} and loja_id is null),
        mudanca as (
          update public.linhas l set ativa = ${ativa}
          from alvo
          where l.id = alvo.id
            and (not ${ativa} or exists (select 1 from public.tons t where t.linha_id = l.id and ${tomComCor(sql)}))
          returning l.id
        )
        select exists (select 1 from mudanca) as mudou from alvo`;
      if (!linha) return null;
      return linha.mudou ? "ok" : "sem_cor";
    },
  };
}
