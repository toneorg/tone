// O loader na página da Loja (docs/arquitetura.md, "Recomendação" 1 a 5):
//  1. lê/gera o id de Visitante; o grupo provisório (último da API, senão o sorteio local) só rotula
//     `window.tone.grupo` e os eventos da página;
//  2. publica `window.tone` (com `ordered`, RF-502) em qualquer página;
//  3. em PDP, pergunta à API, em paralelo e em 2 s no máximo, se o produto tem Linha mapeada
//     (`produto`) e qual o grupo gravado do Visitante e o Selo inline (`visitante`, ADR 0006);
//  4. os dois grupos registram `botao_elegivel` e gravam `_tone_vid` no carrinho; o Grupo de controle
//     para aí, e sem a resposta da API sobre o grupo também (na dúvida, nada aparece); o grupo tone vê
//     o Botão e, com Perfil, o Selo inline (`botao_visto`, `selo_visto` quando entram na tela);
//  5. clique → Widget no iframe (o Selo abre no resultado); carrinho pelo adapter com `_tone_vid` /
//     `_tone_rec`. Ao fechar depois de uma Recomendação, o Selo é pedido de novo à API.
// Em qualquer página, em paralelo: o cartão da Pergunta de acerto (`acerto.ts`, #25).
// Nada aqui pode quebrar a Loja: toda entrada é protegida, toda chamada tem prazo, e com a tone fora
// do ar a página fica como se o script não existisse (o espaço reservado fica vazio).
import type { RespostaProduto, RespostaVisitante, SeloInline } from "@tone/contracts";
import type { ConfigDoLoader } from "@tone/contracts/loader";
import {
  type MensagemCarrinho,
  type MensagemDoLoader,
  type MensagemIniciar,
  PROTOCOLO_TONE,
} from "@tone/contracts/mensagens";
import type { Grupo } from "@tone/engine";
import { perguntarAcerto } from "./acerto.ts";
import { generico } from "./adapters/generico.ts";
import { shopify } from "./adapters/shopify.ts";
import type { Adapter } from "./adapters/tipos.ts";
import { hostDoBotao, mostrarBotao, observarVisto } from "./botao.ts";
import { protegido, relatarErro } from "./erros.ts";
import { criarEventos, type Eventos, postarTexto } from "./eventos.ts";
import { prepararFonte } from "./fonte.ts";
import { esquecerGrupo, grupoGuardado, grupoProvisorio, guardarGrupo } from "./grupo.ts";
import { corpoDoPedido, type PedidoDaPagina } from "./pedido.ts";
import { buscar, comPrazo } from "./rede.ts";
import { esconderSelo, mostrarSelo } from "./selo.ts";
import { UUID } from "./validar.ts";
import { idDoVisitante } from "./visitante.ts";
import { abrirWidget, fotoDaPagina } from "./widget.ts";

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

/** Campos que vão para `/cart/add.js` e para o lote de eventos (um uuid errado derruba o lote). */
const carrinhoValido = (m: MensagemCarrinho): boolean =>
  typeof m.variante === "string" &&
  /^[\w:/.-]{1,128}$/.test(m.variante) &&
  Number.isInteger(m.quantidade) &&
  m.quantidade >= 1 &&
  m.quantidade <= 10 &&
  UUID.test(String(m.recomendacao));

const produtoValido = (r: RespostaProduto | null): r is RespostaProduto => typeof r?.linha?.id === "string";

/** O que a API diz do Visitante, só se a forma bate; senão, "não sei" (`null`). */
function visitanteValido(r: RespostaVisitante | null): RespostaVisitante | null {
  if (r?.grupo !== "tone" && r?.grupo !== "controle") return null;
  const tons = r.selo?.tons;
  const seloOk = Array.isArray(tons) && tons.length > 0 && tons.every((t) => typeof t?.codigo === "string");
  return { grupo: r.grupo, selo: seloOk ? r.selo : null };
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
  /** Lido a cada acesso: o grupo muda quando a API responde. */
  estado: { grupo: Grupo };
  cliente: string | undefined;
  eventos: Eventos;
}): Tone {
  const w = window as unknown as JanelaComTone;
  const fila = Array.isArray(w.tone?.q) ? (w.tone.q as ChamadaNaFila[]) : [];
  const tone: Tone = {
    versao: 1,
    visitante: ctx.visitante,
    get grupo() {
      return ctx.estado.grupo;
    },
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
  return tone;
}

/**
 * O Selo inline da PDP: desenha o que a API mandou e, depois de uma Recomendação, pede de novo
 * (o Perfil só existe com consentimento). Sem resposta válida, esconde.
 */
function controlarSelo(o: {
  urlVisitante: string;
  tema: ConfigDoLoader["tema"];
  linha: string;
  eventos: Eventos;
  abrir: () => void;
}) {
  const desenhar = protegido((selo: SeloInline | null): void => {
    esconderSelo();
    if (!selo) return;
    const el = mostrarSelo(selo, o.tema, hostDoBotao(), o.abrir);
    if (el)
      observarVisto(
        el,
        protegido(() => o.eventos.emitir("selo_visto", { linha: o.linha })),
      );
  });
  const atualizar = (): void => {
    comPrazo((sinal) => buscar<RespostaVisitante>(o.urlVisitante, sinal))
      .then((r) => {
        const v = visitanteValido(r);
        desenhar(v?.grupo === "tone" ? v.selo : null);
      })
      .catch((e) => relatarErro(e, "selo"));
  };
  return { desenhar, atualizar };
}

export async function iniciar(config: ConfigDoLoader): Promise<void> {
  if ((window as unknown as JanelaComTone).tone?.versao) return; // script colado duas vezes

  prepararFonte(config.api);
  const visitante = idDoVisitante();
  const adapter = config.plataforma === "shopify" ? shopify() : generico(config.seletores);
  const cliente = protegido(adapter.cliente)();
  const base = `${config.api}/v1/lojas/${encodeURIComponent(config.loja)}`;
  // `estado.grupo` é lido a cada evento da página: muda quando a API responde.
  const estado = {
    api: config.api,
    loja: config.loja,
    visitante,
    grupo: grupoProvisorio(config.loja_id, visitante, config.controle_pct),
  };
  const eventos = criarEventos(estado);
  publicarTone({ base, visitante, estado, cliente, eventos });

  // Pergunta de acerto, em qualquer página e em paralelo com a PDP (#25). Quem a API já disse ser do
  // Grupo de controle nem pergunta (a API também não mostraria). A resposta corrige o Perfil: na PDP
  // do grupo tone, o Selo é pedido de novo (`aposAcerto` passa a valer quando o Selo existe).
  let aposAcerto = (): void => {};
  if (grupoGuardado(config.loja_id, visitante) !== "controle") {
    perguntarAcerto({ base, visitante, cliente, tema: config.tema, aoResponder: () => aposAcerto() }).catch((e) =>
      relatarErro(e, "acerto"),
    );
  }

  const produto = protegido(adapter.produto, null)();
  if (!produto) return;
  const naPdp = new URLSearchParams(produto as Record<string, string>);
  const urlVisitante = `${base}/visitante?${naPdp}&visitante=${encodeURIComponent(visitante)}`;
  const [resposta, doVisitante] = await comPrazo((sinal) =>
    Promise.all([
      buscar<RespostaProduto>(`${base}/produto?${naPdp}`, sinal),
      buscar<RespostaVisitante>(urlVisitante, sinal).then(visitanteValido),
    ]),
  );
  if (!produtoValido(resposta)) return; // sem Linha mapeada, erro ou prazo: nada aparece
  const linha = resposta.linha.id;

  if (doVisitante) {
    estado.grupo = doVisitante.grupo;
    guardarGrupo(config.loja_id, visitante, doVisitante.grupo);
  }
  eventos.registrar("botao_elegivel", { linha });
  marcarCarrinho(adapter, visitante);
  // ADR 0006: o Grupo de controle não vê o Botão nem o Selo. Sem a resposta da API, também não:
  // o grupo provisório pode discordar do gravado.
  if (doVisitante?.grupo !== "tone") return;

  let widget: { fechar(): void } | null = null;
  let carrinhoMudou = false;
  /** Houve Recomendação no Widget aberto: ao fechar, o Selo é pedido de novo à API. */
  let recomendou = false;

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

  const abrir = (abrirEm: MensagemIniciar["abrir_em"]) =>
    protegido(() => {
      if (widget) return;
      eventos.emitir("widget_aberto", { linha });
      widget = abrirWidget({
        url: config.widget,
        loja: config.loja,
        visitante,
        linha,
        cliente,
        tema: config.tema,
        abrirEm,
        produto: { nome: resposta.linha.nome, imagem: protegido(fotoDaPagina, null)() ?? null },
        aoFechar: (destino) => {
          widget = null;
          eventos.descarregar();
          const url = destino ? protegido(() => adapter.url?.(destino) ?? null, null)() : null;
          if (url) location.assign(url);
          // O carrinho do tema não sabe do que entrou por aqui (toneorg/widget@542cd9e:loader/src/panel.ts).
          else if (carrinhoMudou) location.reload();
          else if (recomendou) {
            recomendou = false;
            selo.atualizar();
          }
        },
        aoReceber: (msg, responder) => {
          if (msg.tipo === "recomendacao") {
            recomendou = true;
            eventos.pagina("recomendacao", { linha: msg.linha, recomendacao: msg.recomendacao, tom: msg.tom });
          } else if (msg.tipo === "carrinho") aoCarrinho(msg, responder);
          else if (msg.tipo === "perfil_apagado") {
            // O Selo some com o Perfil. O id de Visitante fica; o grupo guardado sai, porque a API
            // apagou o Visitante e grava de novo na próxima vez.
            recomendou = false;
            selo.desenhar(null);
            esquecerGrupo();
          }
        },
      });
    });

  const botao = mostrarBotao(config.tema, config.seletores, adapter.ancoraPadrao, abrir("inicio"));
  if (botao)
    observarVisto(
      botao,
      protegido(() => eventos.emitir("botao_visto", { linha })),
    );

  const selo = controlarSelo({ urlVisitante, tema: config.tema, linha, eventos, abrir: abrir("resultado") });
  selo.desenhar(doVisitante.selo);
  aposAcerto = selo.atualizar;
}
