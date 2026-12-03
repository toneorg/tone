// Leitura de Lojas para o runtime público.
import type { PlataformaDaLoja } from "@tone/contracts/loader";
import type { Sql } from "../banco.ts";

/** O que o runtime público precisa saber de uma Loja para aceitar a chamada. */
export type LojaPublica = {
  id: string;
  slug: string;
  dominios: string[];
  /** Fração de Visitantes no Grupo de controle, 0 a 50 (`lojas.controle_pct`, ADR 0006). */
  controlePct: number;
  plataforma: PlataformaDaLoja;
  /** `lojas.aparencia` e `lojas.seletores` como estão no banco; `/l/{loja}.js` filtra o que serve. */
  aparencia: Record<string, unknown>;
  seletores: Record<string, unknown>;
};

export type RepositorioLojas = {
  /** Loja em Onboarding ou ativa com esse slug; pausada, encerrada ou inexistente dá `null`. */
  publicaPorSlug(slug: string): Promise<LojaPublica | null>;
};

export function repositorioLojas(sql: Sql): RepositorioLojas {
  return {
    async publicaPorSlug(slug) {
      const [loja] = await sql<LojaPublica[]>`
        select id, slug, dominios, controle_pct as "controlePct", plataforma, aparencia, seletores
        from public.lojas
        where slug = ${slug} and status in ('onboarding', 'ativa')`;
      return loja ?? null;
    },
  };
}

/** Repositório com cache, que esquece uma Loja quando a API mesma a muda (Aparência salva no painel). */
export type RepositorioLojasComCache = RepositorioLojas & { esquecer(slug: string): void };

/**
 * Guarda as respostas do repositório por `validadeMs` (Loja encontrada ou não), para o CORS não ir
 * ao banco a cada requisição. Mudança de domínio ou de status vale em até `validadeMs`, menos o que
 * passa por `esquecer`.
 */
export function comCache(
  repo: RepositorioLojas,
  validadeMs: number,
  agora: () => number = Date.now,
  maxEntradas = 1_000,
): RepositorioLojasComCache {
  const cache = new Map<string, { loja: LojaPublica | null; expira: number }>();
  return {
    esquecer(slug) {
      cache.delete(slug);
    },
    async publicaPorSlug(slug) {
      const t = agora();
      const guardada = cache.get(slug);
      if (guardada && guardada.expira > t) return guardada.loja;
      const loja = await repo.publicaPorSlug(slug);
      cache.delete(slug);
      // Cheio: sai a entrada mais antiga (o Map guarda a ordem de inserção), não o cache todo.
      if (cache.size >= maxEntradas) cache.delete(cache.keys().next().value ?? "");
      cache.set(slug, { loja, expira: t + validadeMs });
      return loja;
    },
  };
}
