// Arquivos do tema da Loja de desenvolvimento (Horizon, OS 2.0): o espaço reservado do Botão junto do
// formulário de compra (CLS zero, ver apps/loader/src/botao.ts) e o loader. O loader vem do app embed
// do app Shopify (apps/shopify, issue #21); enquanto o embed não estiver ligado no tema, um snippet
// colado no layout faz esse papel e sai quando o embed liga. Funções puras: o `loja-dev.ts` lê o tema,
// aplica e só grava o que mudou.

export const SNIPPET_LOADER = "snippets/tone.liquid";
export const SNIPPET_BOTAO = "snippets/tone-botao.liquid";
export const LAYOUT = "layout/theme.liquid";
export const BLOCO_COMPRA = "blocks/buy-buttons.liquid";
export const CONFIG_DO_TEMA = "config/settings_data.json";

/** Tipo do app embed da tone em `settings_data.json` (handle do app / bloco `loader` / uuid da extensão). */
const EMBED_DA_TONE = /^shopify:\/\/apps\/(?:heytone|tone)\/blocks\/loader\//;

/**
 * Se o app embed da tone está ligado no tema: um bloco do tipo dele em `current.blocks`, sem
 * `disabled: true`. O arquivo pode começar com um comentário `/* ... *\/` que a Shopify põe.
 */
export function embedLigado(settingsData: string): boolean {
  let config: { current?: { blocks?: Record<string, { type?: string; disabled?: boolean }> } };
  try {
    config = JSON.parse(settingsData.replace(/^\s*\/\*[\s\S]*?\*\//, ""));
  } catch {
    return false;
  }
  const blocos = typeof config.current === "object" ? Object.values(config.current.blocks ?? {}) : [];
  return blocos.some((b) => EMBED_DA_TONE.test(b.type ?? "") && b.disabled !== true);
}

/** Tira as linhas que só têm `trecho` (com o recuo). Sem o trecho: devolve igual. */
export function removerLinha(conteudo: string, trecho: string): string {
  return conteudo
    .split("\n")
    .filter((l) => l.trim() !== trecho)
    .join("\n");
}

/** Tag dos produtos da tone na Shopify: só eles ganham o espaço do Botão. */
export const TAG_TONE = "tone";

/** Nome da opção de produto que guarda o código do Tom em cada Variante. */
export const OPCAO_TOM = "Tom";

export function snippetDoLoader(urlApi: string, slug: string): string {
  return `{%- comment -%} tone: loader da Recomendação de tom (scripts/loja-dev do repo toneorg/tone). {%- endcomment -%}
<script src="${urlApi}/l/${slug}.js" async></script>
`;
}

// 48px = ALTURA_PX do Botão em apps/loader/src/botao.ts: o loader desenha dentro sem mudar a altura.
export const SNIPPET_DO_BOTAO = `{%- comment -%} tone: espaço reservado do Botão; vazio se a tone não mostrar nada. {%- endcomment -%}
{%- if product.tags contains '${TAG_TONE}' -%}
  <div data-tone-botao style="min-height:48px;margin-top:12px"></div>
{%- endif -%}
`;

export const RENDER_LOADER = "{% render 'tone' %}";
export const RENDER_BOTAO = "{% render 'tone-botao', product: product %}";

/**
 * Põe `trecho` numa linha própria antes (ou depois) da primeira ocorrência de `ancora`. Já presente:
 * devolve o conteúdo igual. Sem a âncora: `null` (o tema mudou e quem chama decide o que fazer).
 */
export function inserirUmaVez(
  conteudo: string,
  trecho: string,
  ancora: string,
  posicao: "antes" | "depois",
): string | null {
  if (conteudo.includes(trecho)) return conteudo;
  const i = conteudo.indexOf(ancora);
  if (i < 0) return null;
  const inicioDaLinha = conteudo.lastIndexOf("\n", i) + 1;
  const recuo = /^[ \t]*/.exec(conteudo.slice(inicioDaLinha, i))?.[0] ?? "";
  if (posicao === "antes") {
    return `${conteudo.slice(0, inicioDaLinha)}${recuo}  ${trecho}\n${conteudo.slice(inicioDaLinha)}`;
  }
  const fimDaLinha = conteudo.indexOf("\n", i + ancora.length);
  const corte = fimDaLinha < 0 ? conteudo.length : fimDaLinha + 1;
  const quebra = fimDaLinha < 0 ? "\n" : "";
  return `${conteudo.slice(0, corte)}${quebra}${recuo}${trecho}\n${conteudo.slice(corte)}`;
}
