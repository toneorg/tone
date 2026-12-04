// Ponte postMessage com o loader (packages/contracts/src/mensagens.ts): o Widget manda `pronto`,
// espera `iniciar` (tema + `abrir_em`) e depois avisa `recomendacao`, pede `carrinho` (esperando
// `carrinho_resultado`), avisa `perfil_apagado` e `fechar`.
//
// Segurança: só aceita mensagens da janela-mãe (`event.source`), com o marcador `tone: 1`, e da
// origem da Loja. A origem vem de `location.ancestorOrigins` ou do `referrer`; se nenhum existir,
// fica a origem de quem mandou o `iniciar`, e tudo depois disso só vai e vem dela.
// Pedido de carrinho com prazo adaptado de toneorg/widget@542cd9e:journey/src/bridge.ts.
import {
  type DestinoDoWidget,
  ehMensagemDoLoader,
  type MensagemDoWidget,
  type MensagemIniciar,
  PROTOCOLO_TONE,
  type ProdutoDaPagina,
} from "@tone/contracts/mensagens";

export type { DestinoDoWidget };

/** Sem `iniciar` neste prazo, o Widget abre com o tema padrão (o loader pode ser antigo ou lento). */
export const PRAZO_INICIAR_MS = 3000;
/** Sem `carrinho_resultado` neste prazo, o Widget diz que não deu e não tenta de novo sozinho. */
export const PRAZO_CARRINHO_MS = 8000;

export type Inicio = Pick<MensagemIniciar, "tema" | "abrir_em" | "produto"> | null;

/** O produto do `iniciar` só se vier na forma: nome curto e foto em https. Fora dela, nada. */
export function produtoValido(p: unknown): ProdutoDaPagina | undefined {
  if (typeof p !== "object" || p === null) return undefined;
  const { nome, imagem } = p as { nome?: unknown; imagem?: unknown };
  if (typeof nome !== "string" || !nome.trim() || nome.length > 120) return undefined;
  const foto =
    typeof imagem === "string" && imagem.length <= 2000 && /^https:\/\/[^\s"'<>]+$/.test(imagem) ? imagem : null;
  return { nome: nome.trim(), imagem: foto };
}
export type ResultadoCarrinho = { ok: true } | { ok: false; erro: "sem_estoque" | "falha" };

type SemMarcador<T> = T extends unknown ? Omit<T, "tone"> : never;

export interface Ponte {
  /** Dentro de um iframe da Loja (há loader do outro lado). */
  embutido: boolean;
  /** Manda `pronto` e resolve com o `iniciar`, ou `null` sem loader ou depois do prazo. */
  iniciar(): Promise<Inicio>;
  avisar(m: SemMarcador<Exclude<MensagemDoWidget, { tipo: "carrinho" | "pronto" }>>): void;
  carrinho(pedido: { variante: string; recomendacao: string }): Promise<ResultadoCarrinho>;
}

/** O mínimo de `window` que a ponte usa, para testar sem navegador. */
export interface JanelaDaPonte {
  parent: { postMessage(m: unknown, origem: string): void };
  location: { ancestorOrigins?: { length: number; [i: number]: string } };
  document: { referrer: string };
  addEventListener(tipo: "message", fn: (e: MessageEvent) => void): void;
}

function origemDaMae(j: JanelaDaPonte): string | null {
  const ancestrais = j.location.ancestorOrigins;
  if (ancestrais && ancestrais.length > 0 && ancestrais[0]) return ancestrais[0];
  try {
    return j.document.referrer ? new URL(j.document.referrer).origin : null;
  } catch {
    return null;
  }
}

let contador = 0;
function idDePedido(): string {
  contador += 1;
  const aleatorio = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  return `${aleatorio}-${contador}`;
}

export function criarPonte(j: JanelaDaPonte, embutido: boolean): Ponte {
  let origem = embutido ? origemDaMae(j) : null;
  let aoIniciar: ((i: MensagemIniciar) => void) | null = null;
  const pendentes = new Map<string, (r: ResultadoCarrinho) => void>();

  const enviar = (m: SemMarcador<MensagemDoWidget>) => {
    if (!embutido) return;
    // `pronto` não leva dado; antes de saber a origem ele pode ir para qualquer uma.
    const alvo = origem ?? (m.tipo === "pronto" ? "*" : null);
    if (alvo) j.parent.postMessage({ tone: PROTOCOLO_TONE, ...m }, alvo);
  };

  if (embutido) {
    j.addEventListener("message", (e) => {
      if (e.source !== (j.parent as unknown) || !ehMensagemDoLoader(e.data)) return;
      if (origem ? e.origin !== origem : e.data.tipo !== "iniciar") return;
      origem = e.origin;
      const m = e.data;
      if (m.tipo === "iniciar") {
        aoIniciar?.(m);
        aoIniciar = null;
      } else {
        const resolver = pendentes.get(m.pedido);
        if (!resolver) return;
        pendentes.delete(m.pedido);
        resolver(m.ok ? { ok: true } : { ok: false, erro: m.erro ?? "falha" });
      }
    });
  }

  return {
    embutido,
    iniciar: () =>
      new Promise((resolver) => {
        if (!embutido) return resolver(null);
        const prazo = setTimeout(() => {
          aoIniciar = null;
          resolver(null);
        }, PRAZO_INICIAR_MS);
        aoIniciar = (m) => {
          clearTimeout(prazo);
          const produto = produtoValido(m.produto);
          resolver({ tema: m.tema, abrir_em: m.abrir_em, ...(produto ? { produto } : {}) });
        };
        enviar({ tipo: "pronto" });
      }),
    avisar: enviar,
    carrinho: ({ variante, recomendacao }) =>
      new Promise((resolver) => {
        if (!embutido) return resolver({ ok: false, erro: "falha" });
        const pedido = idDePedido();
        const prazo = setTimeout(() => {
          if (pendentes.delete(pedido)) resolver({ ok: false, erro: "falha" });
        }, PRAZO_CARRINHO_MS);
        pendentes.set(pedido, (r) => {
          clearTimeout(prazo);
          resolver(r);
        });
        enviar({ tipo: "carrinho", pedido, variante, recomendacao, quantidade: 1 });
      }),
  };
}
