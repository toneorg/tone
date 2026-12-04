// Aparência da Loja (RF-206, RF-804, issue #30): `lojas.aparencia` (cores, fontes, raio, textos) e a
// posição do Botão em `lojas.seletores.posicao`.
//
// Leitura tolerante: o jsonb pode ter vindo de antes do painel (Admin tone, `pnpm loja-dev`), então
// cada campo inválido ou ausente cai no padrão, campo por campo, para uma Aparência meio errada não
// desligar a Loja. `/l/{loja}.js` e o painel leem pelo mesmo caminho.
//
// Escrita pela API como dona da tabela: o RLS não deixa o Lojista mudar `lojas`, e quem pode mexer
// em qual Loja já foi decidido na rota (`exigirLojaDaSessao`, a mesma regra do RLS).
import {
  type AparenciaDaLoja,
  CHAVES_DE_TEXTO,
  type ChaveDeTexto,
  FONTE_CSS,
  FONTE_GOOGLE,
  MAX_TEXTO,
  POSICAO_PADRAO,
  PosicaoDoBotao,
  RAIO_MAX_PX,
  TEMA_PADRAO,
} from "@tone/contracts";
import type { SeletoresDaLoja } from "@tone/contracts/loader";
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { z } from "zod";
import { exigirLinha, type Sql } from "../banco.ts";

const Cor = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
const Seletor = z.string().min(1).max(300);

const Tema = z.object({
  cor_primaria: Cor.catch(TEMA_PADRAO.cor_primaria),
  cor_texto_primaria: Cor.catch(TEMA_PADRAO.cor_texto_primaria),
  fonte: z.string().trim().regex(FONTE_CSS).nullable().catch(null),
  // Família que saiu do catálogo depois de salva continua aqui: o proxy recusa e o Botão fica com a
  // reserva, sem quebrar a Loja.
  fonte_google: z.string().trim().regex(FONTE_GOOGLE).nullable().catch(null),
  raio_px: z
    .number()
    .int()
    .min(0)
    .transform((r) => Math.min(r, RAIO_MAX_PX))
    .catch(TEMA_PADRAO.raio_px),
  textos: z.record(z.string().max(40), z.string().max(200)).catch({}),
  fotos_das_ancoras: z.boolean().catch(false),
});

const Seletores = z.object({
  botao: Seletor.optional().catch(undefined),
  posicao: PosicaoDoBotao.optional().catch(undefined),
  produto: Seletor.optional().catch(undefined),
});

/** Sem as chaves `undefined`, para o JSON embutido não carregar ruído. */
const semVazios = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** O jsonb como objeto; array, nulo ou escalar viram `{}`. */
const objeto = (v: unknown): object => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {});

/** O tema que vai no `/l/{loja}.js` (e daí para o Widget). */
export function temaDaAparencia(aparencia: unknown): TemaDoWidget {
  return Tema.parse(objeto(aparencia));
}

export function seletoresDaLoja(seletores: unknown): SeletoresDaLoja {
  return semVazios(Seletores.parse(objeto(seletores)));
}

/** `#rgb` → `#rrggbb`, em minúsculas (o formato do painel). */
const seisDigitos = (cor: string) =>
  (cor.length === 4 ? `#${[...cor.slice(1)].map((c) => c + c).join("")}` : cor).toLowerCase();

/**
 * A Aparência como o painel edita: só os textos que a Loja troca (os outros, como o consentimento,
 * ficam com o Admin tone) e dentro dos limites do formulário.
 */
export function aparenciaDoPainel(aparencia: unknown, seletores: unknown): AparenciaDaLoja {
  const tema = temaDaAparencia(aparencia);
  const textos: Partial<Record<ChaveDeTexto, string>> = {};
  for (const chave of CHAVES_DE_TEXTO) {
    const v = tema.textos[chave]?.trim();
    if (v) textos[chave] = v.slice(0, MAX_TEXTO[chave]);
  }
  return {
    cor_primaria: seisDigitos(tema.cor_primaria),
    cor_texto_primaria: seisDigitos(tema.cor_texto_primaria),
    fonte: tema.fonte,
    fonte_google: tema.fonte_google ?? null,
    raio_px: tema.raio_px,
    textos,
    posicao: seletoresDaLoja(seletores).posicao ?? POSICAO_PADRAO,
    fotos_das_ancoras: tema.fotos_das_ancoras ?? false,
  };
}

/** Sem `fonte_google` ou `fotos_das_ancoras`, o salvo fica como está (painel de antes do campo). */
export type AparenciaParaSalvar = Omit<AparenciaDaLoja, "fonte_google" | "fotos_das_ancoras"> & {
  fonte_google?: string | null;
  fotos_das_ancoras?: boolean;
};

export type RepositorioAparencia = {
  /** A Aparência salva da Loja. */
  ler(loja: string): Promise<AparenciaDaLoja>;
  /**
   * Grava a Aparência (já validada pelo contrato) e devolve como ficou. Os textos fora do painel e os
   * outros seletores (`botao`, `produto`, do Admin tone) ficam como estavam.
   */
  salvar(loja: string, a: AparenciaParaSalvar): Promise<AparenciaDaLoja>;
};

type Linha = { aparencia: unknown; seletores: unknown };

export function repositorioAparencia(sql: Sql): RepositorioAparencia {
  const chaves = [...CHAVES_DE_TEXTO];
  return {
    async ler(loja) {
      const l = exigirLinha(await sql<Linha[]>`select aparencia, seletores from public.lojas where id = ${loja}`);
      return aparenciaDoPainel(l.aparencia, l.seletores);
    },

    async salvar(loja, a) {
      // `sql.json` descarta chave `undefined`: sem `fonte_google`, o `||` mantém a salva.
      const { posicao, textos, ...tema } = a;
      const linhas = await sql<Linha[]>`
        update public.lojas set
          aparencia = aparencia || ${sql.json(tema)}::jsonb || jsonb_build_object(
            'textos',
            ((case when jsonb_typeof(aparencia -> 'textos') = 'object' then aparencia -> 'textos' else '{}' end)
              - ${chaves}::text[]) || ${sql.json(textos)}::jsonb
          ),
          seletores = seletores || jsonb_build_object('posicao', ${posicao}::text)
        where id = ${loja}
        returning aparencia, seletores`;
      const l = exigirLinha(linhas);
      return aparenciaDoPainel(l.aparencia, l.seletores);
    },
  };
}
