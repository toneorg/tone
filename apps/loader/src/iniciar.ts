// O loader na página da Loja (docs/arquitetura.md, "Recomendação" 1 a 5):
//  1. lê/gera o id de Visitante e sorteia o grupo com o mesmo hash da API (id da Loja, não o slug);
//  2. publica `window.tone` (com `ordered`, RF-502) em qualquer página;
//  3. em PDP, pergunta à API se o produto tem Linha mapeada (2 s no máximo);
//  4. os dois grupos registram `botao_elegivel` e gravam `_tone_vid` no carrinho; o Grupo de controle
//     para aí, o grupo tone vê o Botão (`botao_visto` quando ele entra na tela);
//  5. clique → Widget no iframe; carrinho pelo adapter com `_tone_vid` / `_tone_rec`.
// Nada aqui pode quebrar a Loja: toda entrada é protegida, toda chamada tem prazo, e com a tone fora
// do ar a página fica como se o script não existisse (o espaço reservado fica vazio).
import type { RespostaProduto } from "@tone/contracts";
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { type MensagemCarrinho, type MensagemDoLoader, PROTOCOLO_TONE } from "@tone/contracts/mensagens";
import type { Grupo } from "@tone/engine";
import { sortearGrupo } from "@tone/engine/sorteio";
import { generico } from "./adapters/generico.ts";
import { shopify } from "./adapters/shopify.ts";
import type { Adapter, ProdutoDaPagina } from "./adapters/tipos.ts";
import { mostrarBotao, observarVisto } from "./botao.ts";
import { criarEventos, type Eventos, postarTexto } from "./eventos.ts";
import { corpoDoPedido, type PedidoDaPagina } from "./pedido.ts";
import { idDoVisitante } from "./visitante.ts";
import { abrirWidget } from "./widget.ts";

/** Prazo da API para o Botão aparecer; passou, a tone some desta página (RNF-03). */
export const PRAZO_MS = 2000;
/** Marca de sessão: `_tone_vid` já foi gravado neste carrinho. */
const CHAVE_CARRINHO = "tone_carrinho";

type ChamadaNaFila = [string, ...unknown[]];

export type Tone = {
  versao: 1;
  visitante: string;
  grupo: Grupo;
  /** Página de obrigado de Lojas sem webhook (RF-502). Nunca rejeita; `true` quando a API aceitou. */
  ordered(pedido: PedidoDaPagina): Promise<boolean>;
  /**
   * Fila para chamar antes (ou depois) do script carregar, sem quebrar a página:
   * `window.tone = window.tone || {q: []}; tone.q.push(["ordered", {...}])`.
   */
  q: { push(chamada: ChamadaNaFila): void };
};

type JanelaComTone = { tone?: { versao?: number; q?: unknown } };

export const protegido =
  <A extends unknown[], R>(fn: (...args: A) => R, senao?: R) =>
  (...args: A): R | undefined => {
    try {
      return fn(...args);
    } catch {
      return senao; // nunca deixa um erro da tone chegar à página da Loja
    }
  };

/** Campos que vão para `/cart/add.js` e para o lote de eventos (um uuid errado derruba o lote). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const carrinhoValido = (m: MensagemCarrinho): boolean =>
  typeof m.variante === "string" &&
  /^[\w:/.-]{1,128}$/.test(m.variante) &&
  Number.isInteger(m.quantidade) &&
  m.quantidade >= 1 &&
  m.quantidade <= 10 &&
  UUID.test(String(m.recomendacao));

async function buscarProduto(base: string, produto: ProdutoDaPagina): Promise<RespostaProduto | null> {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), PRAZO_MS);
  try {
    const r = await fetch(`${base}/produto?${new URLSearchParams(produto as Record<string, string>)}`, {
      signal: controle.signal,
      credentials: "omit",
    });
    if (!r.ok) return null;
    const corpo = (await r.json()) as RespostaProduto;
    return typeof corpo?.linha?.id === "string" ? corpo : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Grava `_tone_vid` uma vez por carrinho (a Shopify abre outro carrinho depois do checkout). */
function marcarCarrinho(adapter: Adapter, visitante: string): void {
  const marca = `${visitante}|${protegido(adapter.idDoCarrinho, "")()}`;
  try {
    if (sessionStorage.getItem(CHAVE_CARRINHO) === marca) return;
    sessionStorage.setItem(CHAVE_CARRINHO, marca);
  } catch {
    // armazenamento bloqueado: marca a cada PDP
  }
  adapter.marcarVisitante(visitante).catch(() => {
    try {
      sessionStorage.removeItem(CHAVE_CARRINHO);
    } catch {
      // nada a desfazer
    }
  });
}

/** `window.tone`, com as chamadas que a página enfileirou antes do script já executadas. */
function publicarTone(ctx: {
  base: string;
  visitante: string;
  grupo: Grupo;
  cliente: string | undefined;
  eventos: Eventos;
}): void {
  const w = window as unknown as JanelaComTone;
  const fila = Array.isArray(w.tone?.q) ? (w.tone.q as ChamadaNaFila[]) : [];
  const tone: Tone = {
    versao: 1,
    visitante: ctx.visitante,
    grupo: ctx.grupo,
    async ordered(pedido) {
      try {
        const corpo = corpoDoPedido(pedido, ctx.visitante, ctx.cliente);
        if (!corpo) return false;
        ctx.eventos.pagina("pedido", { pedido: corpo.pedido });
        return (await postarTexto(`${ctx.base}/pedidos`, corpo)).ok;
      } catch {
        return false;
      }
    },
    q: {
      push: protegido(([metodo, ...args]: ChamadaNaFila) => {
        if (metodo === "ordered") void tone.ordered(args[0] as PedidoDaPagina);
      }),
    },
  };
  w.tone = tone;
  for (const chamada of fila) tone.q.push(chamada);
}

export async function iniciar(config: ConfigDoLoader): Promise<void> {
  if ((window as unknown as JanelaComTone).tone?.versao) return; // script colado duas vezes

  const visitante = idDoVisitante();
  const grupo = sortearGrupo(visitante, config.loja_id, config.controle_pct);
  const adapter = config.plataforma === "shopify" ? shopify() : generico(config.seletores);
  const cliente = protegido(adapter.cliente)();
  const base = `${config.api}/v1/lojas/${encodeURIComponent(config.loja)}`;
  const eventos = criarEventos({ api: config.api, loja: config.loja, visitante, grupo });
  publicarTone({ base, visitante, grupo, cliente, eventos });

  const produto = protegido(adapter.produto, null)();
  if (!produto) return;
  const resposta = await buscarProduto(base, produto);
  if (!resposta) return; // sem Linha mapeada, erro ou prazo: nada aparece
  const linha = resposta.linha.id;

  eventos.registrar("botao_elegivel", { linha });
  marcarCarrinho(adapter, visitante);
  if (grupo === "controle") return; // ADR 0006: não vê o Botão

  let widget: { fechar(): void } | null = null;
  let carrinhoMudou = false;

  const aoCarrinho = (msg: MensagemCarrinho, responder: (m: MensagemDoLoader) => void): void => {
    const fim = (ok: boolean, erro?: "sem_estoque" | "falha") =>
      responder({ tone: PROTOCOLO_TONE, tipo: "carrinho_resultado", pedido: msg.pedido, ok, erro });
    if (!carrinhoValido(msg)) {
      fim(false, "falha");
      return;
    }
    adapter
      .adicionar(msg, visitante)
      .then((r) => {
        if (!r.ok) return fim(false, r.erro);
        carrinhoMudou = true;
        eventos.emitir("carrinho", { linha, recomendacao: msg.recomendacao });
        fim(true);
      })
      .catch(() => fim(false, "falha"));
  };

  const abrir = protegido(() => {
    if (widget) return;
    eventos.emitir("widget_aberto", { linha });
    widget = abrirWidget({
      url: config.widget,
      loja: config.loja,
      visitante,
      linha,
      cliente,
      tema: config.tema,
      aoFechar: () => {
        widget = null;
        eventos.descarregar();
        // O carrinho do tema não sabe do que entrou por aqui (toneorg/widget@542cd9e:loader/src/panel.ts).
        if (carrinhoMudou) location.reload();
      },
      aoReceber: (msg, responder) => {
        if (msg.tipo === "recomendacao") {
          eventos.pagina("recomendacao", { linha: msg.linha, recomendacao: msg.recomendacao, tom: msg.tom });
        } else if (msg.tipo === "carrinho") aoCarrinho(msg, responder);
        // `perfil_apagado`: o Selo inline (#18) esquece o Perfil; o id de Visitante fica, para o
        // grupo do sorteio não mudar (ADR 0006).
      },
    });
  });

  const botao = mostrarBotao(config.tema, config.seletores, adapter.ancoraPadrao, abrir);
  if (botao)
    observarVisto(
      botao,
      protegido(() => eventos.emitir("botao_visto", { linha })),
    );
}
