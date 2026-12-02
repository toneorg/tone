// O que o loader precisa da página de cada plataforma. Uma implementação fina por plataforma; o resto
// do loader não sabe de Shopify. Adaptado de toneorg/widget@542cd9e:loader/src/adapters/types.ts.

/** Como achar o produto da página na API: id externo ou handle (`GET produto?id=|handle=`). */
export type ProdutoDaPagina = { id: string } | { handle: string };

export type ResultadoDoCarrinho = { ok: true } | { ok: false; erro: "sem_estoque" | "falha" };

export interface Adapter {
  /** O produto desta página, ou `null` fora de página de produto. */
  produto(): ProdutoDaPagina | null;
  /** Id da cliente logada na plataforma, quando a página expõe. */
  cliente(): string | undefined;
  /** Onde o Botão entra quando nem o tema nem a config dizem. */
  ancoraPadrao: string | undefined;
  /** Adiciona a Variante e grava `_tone_vid` / `_tone_rec` no carrinho (RF-306). */
  adicionar(
    variante: string,
    quantidade: number,
    visitante: string,
    recomendacao: string,
  ): Promise<ResultadoDoCarrinho>;
  /** Grava `_tone_vid` no carrinho, para o Pedido chegar com o Visitante e o grupo (RF-503). */
  marcarVisitante(visitante: string): Promise<void>;
}
