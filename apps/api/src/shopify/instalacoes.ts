// Instalação e desinstalação do app Shopify no banco (issue #21, RF-102). Roda como dona das tabelas
// (service role): nenhuma Loja chega aqui sem um OAuth ou um webhook assinado pela Shopify.
//
// Ligar e desligar a Loja é o `lojas.status`: o runtime e o `/l/{loja}.js` só atendem Lojas em
// Onboarding ou ativas. `app/uninstalled` pausa; reinstalar reativa só a Loja que o desinstalar
// pausou (uma pausa do Admin tone segue valendo).
import type { Sql, Transacao } from "../banco.ts";
import type { ColunasDoPar } from "./tokens.ts";

export type Instalacao = {
  shop: string;
  /** Par de tokens expiráveis já cifrado (`colunasDoPar`). */
  tokens: ColunasDoPar;
  escopos: string[];
  /** Da Admin API: nome da loja e host do domínio principal (vira domínio aceito no CORS). */
  nome: string;
  dominioPrincipal: string | null;
};

/** Colunas de `lojas_shopify` sem token nenhum: desinstalação e `shop/redact`. */
export const SEM_TOKENS = {
  token_cifrado: "",
  token_expira_em: null,
  refresh_cifrado: "",
  refresh_expira_em: null,
  reautorizar_desde: null,
  escopos: [] as string[],
};

export type RepositorioInstalacoes = {
  /** Grava a instalação e devolve o slug da Loja (criada em Onboarding se a loja for nova). */
  instalar(i: Instalacao): Promise<{ slug: string; nova: boolean }>;
  /**
   * Apaga o token e pausa a Loja. `null` se a loja nunca instalou ou se instalou de novo depois de
   * `disparadoEm` (webhook atrasado).
   */
  desinstalar(shop: string, disparadoEm: Date): Promise<{ slug: string } | null>;
};

/** Slug a partir do subdomínio `.myshopify.com`, no formato de `lojas.slug`. */
export function slugDoShop(shop: string): string {
  const base = shop
    .replace(/\.myshopify\.com$/, "")
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/^-+/, "")
    .slice(0, 50);
  return base.length >= 2 ? base : `loja-${base}`;
}

async function lojaDoShop(tx: Transacao, shop: string): Promise<{ id: string; reinstalacao: boolean } | null> {
  const [instalada] = await tx<{ id: string; reinstalacao: boolean }[]>`
    select loja_id as id, desinstalado_em is not null as reinstalacao
    from public.lojas_shopify where shop = ${shop}`;
  if (instalada) return instalada;
  // Loja que o time tone já criou (Onboarding) com o domínio da Shopify.
  const [criada] = await tx<{ id: string }[]>`
    select id from public.lojas
    where plataforma = 'shopify' and ${shop} = any (dominios)
    order by criado_em limit 1`;
  return criada ? { id: criada.id, reinstalacao: false } : null;
}

async function criarLoja(tx: Transacao, i: Instalacao): Promise<string> {
  const base = slugDoShop(i.shop);
  for (const slug of [base, `${base}-${crypto.randomUUID().slice(0, 6)}`]) {
    const [loja] = await tx<{ id: string }[]>`
      insert into public.lojas (slug, nome, plataforma)
      values (${slug}, ${i.nome.trim() || i.shop}, 'shopify')
      on conflict (slug) do nothing
      returning id`;
    if (loja) return loja.id;
  }
  throw new Error("sem slug livre para a Loja nova");
}

export function repositorioInstalacoes(sql: Sql): RepositorioInstalacoes {
  return {
    instalar: (i) =>
      sql.begin(async (tx) => {
        const existente = await lojaDoShop(tx, i.shop);
        const lojaId = existente?.id ?? (await criarLoja(tx, i));
        const dominios = [i.shop, ...(i.dominioPrincipal ? [i.dominioPrincipal] : [])];
        const [loja] = await tx<{ slug: string }[]>`
          update public.lojas set
            dominios = array(select distinct d from unnest(dominios || ${dominios}::text[]) as d),
            status = case when status = 'pausada' and ${existente?.reinstalacao ?? false} then 'ativa' else status end
          where id = ${lojaId}
          returning slug`;
        // Reinstalar ou reautorizar grava o par novo e limpa `reautorizar_desde` (o OAuth novo aposenta
        // os refresh tokens anteriores na Shopify).
        await tx`
          insert into public.lojas_shopify ${tx({ loja_id: lojaId, shop: i.shop, escopos: i.escopos, ...i.tokens })}
          on conflict (loja_id) do update set
            shop = excluded.shop, token_cifrado = excluded.token_cifrado, token_expira_em = excluded.token_expira_em,
            refresh_cifrado = excluded.refresh_cifrado, refresh_expira_em = excluded.refresh_expira_em,
            reautorizar_desde = null, escopos = excluded.escopos, instalado_em = now(), desinstalado_em = null`;
        if (!loja) throw new Error("Loja sumiu durante a instalação");
        return { slug: loja.slug, nova: !existente };
      }),

    desinstalar: (shop, disparadoEm) =>
      sql.begin(async (tx) => {
        // Os tokens morrem na desinstalação: não ficam nem cifrados.
        const [inst] = await tx<{ lojaId: string }[]>`
          update public.lojas_shopify set ${tx(SEM_TOKENS)}, desinstalado_em = now()
          -- 5 s de folga para relógios diferentes entre a Shopify e o banco.
          where shop = ${shop} and instalado_em <= ${disparadoEm}::timestamptz + interval '5 seconds'
          returning loja_id as "lojaId"`;
        if (!inst) return null;
        const [loja] = await tx<{ slug: string }[]>`
          update public.lojas set status = case when status in ('onboarding', 'ativa') then 'pausada' else status end
          where id = ${inst.lojaId}
          returning slug`;
        return loja ? { slug: loja.slug } : null;
      }),
  };
}
