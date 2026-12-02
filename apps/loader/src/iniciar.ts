// O loader na página da Loja (docs/arquitetura.md, "Recomendação" 1 a 5):
//  1. lê/gera o id de Visitante e sorteia o grupo com o mesmo hash da API (id da Loja, não o slug);
//  2. publica `window.tone` (com `ordered`, RF-502) em qualquer página;
//  3. em PDP, pergunta à API se o produto tem Linha mapeada (2 s no máximo);
//  4. Grupo de controle: registra `botao_elegivel` e para. Grupo tone: também `botao_elegivel`, e
//     mostra o Botão (`botao_visto` quando ele entra na tela);
//  5. clique → Widget no iframe; carrinho pelo adapter com `_tone_vid` / `_tone_rec`.
// Nada aqui pode quebrar a Loja: toda entrada é protegida, toda chamada tem prazo, e com a tone fora
// do ar a página fica como se o script não existisse (o espaço reservado fica vazio).
import type { RespostaProduto } from "@tone/contracts";
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { PROTOCOLO_TONE } from "@tone/contracts/mensagens";
import type { Grupo } from "@tone/engine";
import { sortearGrupo } from "@tone/engine/sorteio";
import { generico } from "./adapters/generico.ts";
import { shopify } from "./adapters/shopify.ts";
import type { Adapter, ProdutoDaPagina } from "./adapters/tipos.ts";
import { mostrarBotao, observarVisto } from "./botao.ts";
import { criarEventos } from "./eventos.ts";
import { corpoDoPedido, type PedidoDaPagina } from "./pedido.ts";
import { idDoVisitante } from "./visitante.ts";
import { abrirWidget } from "./widget.ts";

/** Prazo da API para o Botão aparecer; passou, a tone some desta página (RNF-03). */
export const PRAZO_MS = 2000;
/** Marca de sessão: `_tone_vid` já foi gravado no carrinho nesta aba. */
const CHAVE_CARRINHO = "tone_carrinho";

export type Tone = {
  versao: 1;
  visitante: string;
  grupo: Grupo;
  /** Página de obrigado de Lojas sem webhook (RF-502). Nunca rejeita; `true` quando a API aceitou. */
  ordered(pedido: PedidoDaPagina): Promise<boolean>;
};

type JanelaComTone = { tone?: Partial<Tone> & { q?: [string, ...unknown[]][] } };

export const protegido =
  <A extends unknown[], R>(fn: (...args: A) => R, senao?: R) =>
  (...args: A): R | undefined => {
    try {
      return fn(...args);
    } catch {
      return senao; // nunca deixa um erro da tone chegar à página da Loja
    }
  };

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

function marcarCarrinhoUmaVez(adapter: Adapter, visitante: string): void {
  try {
    if (sessionStorage.getItem(CHAVE_CARRINHO) === visitante) return;
    sessionStorage.setItem(CHAVE_CARRINHO, visitante);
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

export async function iniciar(config: ConfigDoLoader): Promise<void> {
  const w = window as unknown as JanelaComTone;
  if (w.tone?.versao) return; // script colado duas vezes
  const fila = Array.isArray(w.tone?.q) ? w.tone.q : [];

  const visitante = idDoVisitante();
  const grupo = sortearGrupo(visitante, config.loja_id, config.controle_pct);
  const adapter = config.plataforma === "shopify" ? shopify() : generico(config.seletores);
  const cliente = protegido(adapter.cliente)();
  const base = `${config.api}/v1/lojas/${encodeURIComponent(config.loja)}`;
  const eventos = criarEventos({ api: config.api, loja: config.loja, visitante, grupo });

  const tone: Tone = {
    versao: 1,
    visitante,
    grupo,
    async ordered(pedido) {
      try {
        const corpo = corpoDoPedido(pedido, visitante, cliente);
        if (!corpo) return false;
        eventos.pagina("pedido", { pedido: String(pedido.orderId) });
        const r = await fetch(`${base}/pedidos`, {
          method: "POST",
          body: JSON.stringify(corpo),
          headers: { "Content-Type": "text/plain" },
          keepalive: true,
          credentials: "omit",
        });
        return r.ok;
      } catch {
        return false;
      }
    },
  };
  w.tone = tone;
  // Chamadas feitas antes do script carregar: `window.tone = {q: [["ordered", {...}]]}`.
  for (const [metodo, ...args] of fila) {
    if (metodo === "ordered") void tone.ordered(args[0] as PedidoDaPagina);
  }

  const produto = protegido(adapter.produto, null)();
  if (!produto) return;
  const resposta = await buscarProduto(base, produto);
  if (!resposta) return; // sem Linha mapeada, erro ou prazo: nada aparece
  const linha = resposta.linha.id;

  eventos.registrar("botao_elegivel", { linha });
  marcarCarrinhoUmaVez(adapter, visitante);
  if (grupo === "controle") return; // ADR 0006: não vê o Botão

  let widget: { fechar(): void } | null = null;
  let carrinhoMudou = false;

  const abrir = protegido(() => {
    if (widget) return;
    eventos.registrar("widget_aberto", { linha });
    eventos.pagina("widget_aberto", { linha });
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
        } else if (msg.tipo === "carrinho") {
          const fim = (ok: boolean, erro?: "sem_estoque" | "falha") =>
            responder({ tone: PROTOCOLO_TONE, tipo: "carrinho_resultado", pedido: msg.pedido, ok, erro });
          adapter
            .adicionar(msg.variante, msg.quantidade, visitante, msg.recomendacao)
            .then((r) => {
              if (!r.ok) return fim(false, r.erro);
              carrinhoMudou = true;
              eventos.registrar("carrinho", { linha, recomendacao: msg.recomendacao });
              eventos.pagina("carrinho", { linha, recomendacao: msg.recomendacao });
              fim(true);
            })
            .catch(() => fim(false, "falha"));
        }
        // `perfil_apagado`: o Selo inline (#18) esquece o Perfil; o id de Visitante fica, para o
        // grupo do sorteio não mudar (ADR 0006).
      },
    });
  });

  const botao = mostrarBotao(config.tema, config.seletores, adapter.ancoraPadrao, abrir);
  if (!botao) return;
  observarVisto(
    botao,
    protegido(() => {
      eventos.registrar("botao_visto", { linha });
      eventos.pagina("botao_visto", { linha });
    }),
  );
}
