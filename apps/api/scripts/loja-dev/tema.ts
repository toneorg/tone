// Arquivos do tema da Loja de desenvolvimento (Horizon, OS 2.0): o snippet que carrega o loader em
// todas as páginas e o espaço reservado do Botão junto do formulário de compra (CLS zero, ver
// apps/loader/src/botao.ts). Funções puras: o `loja-dev.ts` lê o tema, aplica e só grava o que mudou.

export const SNIPPET_LOADER = "snippets/tone.liquid";
export const SNIPPET_BOTAO = "snippets/tone-botao.liquid";
export const LAYOUT = "layout/theme.liquid";
export const BLOCO_COMPRA = "blocks/buy-buttons.liquid";

/** Tag dos produtos da tone na Shopify: só eles ganham o espaço do Botão. */
export const TAG_TONE = "tone";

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
  if (posicao === "antes") {
    const inicioDaLinha = conteudo.lastIndexOf("\n", i) + 1;
    const recuo = /^[ \t]*/.exec(conteudo.slice(inicioDaLinha, i))?.[0] ?? "";
    return `${conteudo.slice(0, inicioDaLinha)}${recuo}  ${trecho}\n${conteudo.slice(inicioDaLinha)}`;
  }
  const fimDaLinha = conteudo.indexOf("\n", i + ancora.length);
  const corte = fimDaLinha < 0 ? conteudo.length : fimDaLinha + 1;
  const inicioDaLinha = conteudo.lastIndexOf("\n", i) + 1;
  const recuo = /^[ \t]*/.exec(conteudo.slice(inicioDaLinha, i))?.[0] ?? "";
  const quebra = fimDaLinha < 0 ? "\n" : "";
  return `${conteudo.slice(0, corte)}${quebra}${recuo}${trecho}\n${conteudo.slice(corte)}`;
}
