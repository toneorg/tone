// Config que a API embute em `/l/{loja}.js` (RF-101, issue #16). Só tipos, sem zod: o loader tem
// orçamento de 15 KB gzip. A API monta este objeto a partir de `lojas` (aparencia, seletores,
// controle_pct) e das URLs públicas dela e do Widget.
import type { ConfigDeErros } from "./erros.ts";
import type { TemaDoWidget } from "./mensagens.ts";
import type { POSICOES_DO_BOTAO } from "./tema.ts";

/** Plataformas da coluna `lojas.plataforma`. Só a Shopify tem adapter próprio no MVP. */
export type PlataformaDaLoja = "shopify" | "vtex" | "woocommerce" | "outra";

/** Onde e como o loader acha as coisas na página da Loja (`lojas.seletores`, todos opcionais). */
export interface SeletoresDaLoja {
  /** Elemento ao lado do qual o Botão entra, quando o tema não reservou `[data-tone-botao]`. */
  botao?: string;
  /** Antes ou depois do elemento de `botao` (padrão: depois). */
  posicao?: (typeof POSICOES_DO_BOTAO)[number];
  /** Adapter genérico: elemento com o id do produto (`data-tone-produto`, `content`, `value` ou texto). */
  produto?: string;
}

export interface ConfigDoLoader {
  /** Origem pública da API (sem barra no fim), para `/v1/lojas/{loja}/…`. */
  api: string;
  /** URL do Widget; o iframe abre em `{widget}/?loja=&visitante=&linha=&cliente=`. */
  widget: string;
  /** Slug da Loja, o que vai nas URLs da API e do Widget. */
  loja: string;
  /** Id (uuid) da Loja: entra no sorteio do Grupo de controle, igual à API (`sortearGrupo`). */
  loja_id: string;
  plataforma: PlataformaDaLoja;
  /**
   * Fração de Visitantes no Grupo de controle, 0 a 50 (ADR 0006). No loader, só para o grupo
   * provisório que rotula eventos da página: quem decide o grupo é a API (`GET visitante`).
   */
  controle_pct: number;
  tema: TemaDoWidget;
  seletores: SeletoresDaLoja;
  /** Erros do loader para o Sentry (`@tone/contracts/erros`); ausente = desligado. */
  erros?: ConfigDeErros;
}

/**
 * Config que a API põe no `index.html` do Widget (`<meta name="tone-config" content="{json}">`,
 * apps/api/src/rotas/widget.ts), para o mesmo build servir em qualquer endereço.
 */
export interface ConfigDaPaginaDoWidget {
  /** Origem pública da API (sem barra no fim). */
  api: string;
  /** Erros do Widget para o Sentry; ausente = desligado. */
  erros?: ConfigDeErros;
}
