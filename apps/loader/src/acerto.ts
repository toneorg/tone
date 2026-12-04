// O cartão da Pergunta de acerto (RF-603 a RF-605, issue #25): em qualquer página da Loja, o loader
// pergunta à API se há uma Pergunta pendente para este Visitante (`GET acerto/pendente`). Com 200,
// mostra um cartão discreto no canto inferior, fixo (não empurra a página: CLS zero), nunca modal,
// num shadow root como o Botão e o Selo, e conta a exibição (`exibida`; a API deduplica a visita de
// 12 h). Um toque numa resposta manda `respondida`; o X ou Esc manda `fechada` e o Pedido não pergunta
// mais. 404 (o caso de quase toda página, com cache privado de 1 h), erro, prazo ou resposta fora da
// forma: nada aparece. O Grupo de controle nunca vê (a API filtra; o loader nem pergunta quando o
// grupo guardado da API é controle). O swatch é do produto, nunca cor ou escala de pele.
import type { AcaoNoAcerto, OpcaoDeAcerto, RespostaAcertoPendente } from "@tone/contracts";
import type { TemaDoWidget } from "@tone/contracts/mensagens";
import { protegido } from "./erros.ts";
import { enviar, postarTexto } from "./eventos.ts";
import { usarFonte } from "./fonte.ts";
import { buscar, comPrazo } from "./rede.ts";
import { CLIENTE, UUID } from "./validar.ts";

export const ATRIBUTO_HOST_ACERTO = "data-tone-acerto-host";
/** Depois da resposta, o agradecimento fica isto na tela e o cartão some. */
export const AGRADECIMENTO_MS = 4000;

/** O texto de cada resposta de um toque (RF-604). */
const ROTULOS: Record<OpcaoDeAcerto, string> = {
  certo: "Ficou certo",
  mais_claro: "Mais clara que minha pele",
  mais_escuro: "Mais escura que minha pele",
  subtom_amarelado: "Amarelado",
  subtom_rosado: "Rosado",
  subtom_acinzentado: "Acinzentado",
  ainda_nao_usei: "Ainda não usei",
};

/** A ordem do cartão; a lista interna é o grupo "Subtom estranho". Os testes conferem que cobre todas. */
export const ORDEM_DO_CARTAO: (OpcaoDeAcerto | OpcaoDeAcerto[])[] = [
  "certo",
  "mais_claro",
  "mais_escuro",
  ["subtom_amarelado", "subtom_rosado", "subtom_acinzentado"],
  "ainda_nao_usei",
];

const HEX = /^#[0-9a-f]{3,8}$/i;

// Posição no host (estilo inline vence o CSS da Loja); o resto no shadow root.
const POSICAO =
  "position:fixed;z-index:2147482000;bottom:16px;inset-inline-end:16px;width:min(360px,calc(100vw - 32px));margin:0";

const ESTILO = `:host{all:initial}
section{box-sizing:border-box;display:grid;gap:12px;padding:16px;background:#fff;color:#1f1f1f;font:14px/1.4 var(--f);border-radius:min(var(--r),16px);box-shadow:0 6px 24px rgba(0,0,0,.18),0 0 0 1px rgba(0,0,0,.06)}
header{display:flex;align-items:center;gap:12px}
i{flex:none;width:48px;height:48px;border-radius:8px;overflow:hidden;background:var(--h,#eee)}
img{width:100%;height:100%;object-fit:cover;display:block}
h2{flex:1;margin:0;font:600 15px/1.3 var(--f)}
div,fieldset{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;border:0;min-width:0}
fieldset[hidden]{display:none}
legend{float:left;width:100%;padding:0 0 4px;font-size:13px;color:#4d4d4d}
button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border:1px solid #ccc;border-radius:22px;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:hover{border-color:var(--c)}
button:active{scale:.96}
button{transition:scale 150ms cubic-bezier(.2,0,0,1),border-color 150ms}
button:focus-visible{outline:2px solid var(--c);outline-offset:2px}
header button{width:44px;padding:0;border:0;font-size:22px;line-height:1}
small{font-size:11px;color:#777}
p{margin:0}
p:empty{display:none}`;

/** `document.createElement` com atributos e filhos. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  atributos: Record<string, string> = {},
  ...filhos: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  e.append(...filhos);
  return e;
}

/** A forma mínima que o cartão usa; fora dela, nada aparece. */
const pendenteValido = (p: RespostaAcertoPendente | null): p is RespostaAcertoPendente =>
  typeof p?.item === "string" &&
  UUID.test(p.item) &&
  typeof p.linha?.nome === "string" &&
  typeof p.tom?.codigo === "string";

export function esconderCartaoDeAcerto(): void {
  for (const host of document.querySelectorAll(`[${ATRIBUTO_HOST_ACERTO}]`)) host.remove();
}

/** A foto do Tom: o swatch publicado, senão a Cor de referência; sem nenhum dos dois, cinza. */
function foto(tom: RespostaAcertoPendente["tom"]): HTMLElement {
  const moldura = el("i", { "aria-hidden": "true" });
  if (tom.hex && HEX.test(tom.hex)) moldura.style.setProperty("--h", tom.hex);
  if (tom.swatch_url?.startsWith("https://")) {
    const img = el("img", { src: tom.swatch_url, alt: "", loading: "lazy", referrerpolicy: "no-referrer" });
    img.addEventListener("error", () => img.remove());
    moldura.append(img);
  }
  return moldura;
}

/**
 * Desenha o cartão e devolve o host. `aoAgir` recebe a resposta tocada, ou `null` quando ela fecha
 * (X ou Esc) antes de responder.
 */
export function mostrarCartaoDeAcerto(
  pendente: RespostaAcertoPendente,
  tema: TemaDoWidget,
  aoAgir: (resposta: OpcaoDeAcerto | null) => void,
): HTMLElement {
  esconderCartaoDeAcerto();
  const host = el("div", { [ATRIBUTO_HOST_ACERTO]: "" });
  host.style.cssText = POSICAO;
  host.style.setProperty("--c", tema.cor_primaria);
  host.style.setProperty("--r", `${tema.raio_px}px`);
  host.style.setProperty("--f", usarFonte(tema, "system-ui,sans-serif"));

  let respondida = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sair = (): void => {
    clearTimeout(timer);
    host.remove();
  };
  const fechar = protegido((): void => {
    sair();
    if (!respondida) aoAgir(null);
  });

  const titulo = el(
    "h2",
    { id: "tone-acerto-titulo" },
    `Como ficou a ${pendente.linha.nome} no tom ${pendente.tom.codigo}?`,
  );
  const x = el("button", { type: "button", "aria-label": "Fechar" }, el("span", { "aria-hidden": "true" }, "×"));
  x.addEventListener("click", fechar);
  // Anunciado pelo leitor de tela quando ganha texto (já existe desde o início, vazio).
  const status = el("p", { role: "status" });

  const opcoes = el("div");
  const responder = (opcao: OpcaoDeAcerto) =>
    protegido((): void => {
      if (respondida) return;
      respondida = true;
      const focoDentro = host.shadowRoot?.activeElement != null;
      opcoes.remove();
      status.textContent =
        opcao === "ainda_nao_usei" ? "Combinado, perguntamos de novo mais tarde." : "Obrigado por contar!";
      if (focoDentro) x.focus();
      timer = setTimeout(sair, AGRADECIMENTO_MS);
      aoAgir(opcao);
    });
  const botao = (opcao: OpcaoDeAcerto): HTMLButtonElement => {
    const b = el("button", { type: "button" }, ROTULOS[opcao]);
    b.addEventListener("click", responder(opcao));
    return b;
  };
  for (const item of ORDEM_DO_CARTAO) {
    if (!Array.isArray(item)) {
      opcoes.append(botao(item));
      continue;
    }
    // "Subtom estranho" abre as três respostas no lugar dele: menos alvos de uma vez no cartão.
    const grupo = el("fieldset", { hidden: "" }, el("legend", {}, "Que subtom ficou?"), ...item.map(botao));
    const abrir = el("button", { type: "button", "aria-expanded": "false" }, "Subtom estranho");
    abrir.addEventListener(
      "click",
      protegido((): void => {
        abrir.remove();
        grupo.hidden = false;
        (grupo.querySelector("button") as HTMLButtonElement | null)?.focus();
      }),
    );
    opcoes.append(abrir, grupo);
  }

  const cartao = el(
    "section",
    { "aria-labelledby": "tone-acerto-titulo" },
    el("header", {}, foto(pendente.tom), titulo, x),
    opcoes,
    status,
    el("small", {}, "por tone"),
  );
  // Esc só com o foco no cartão: a tecla segue sendo da Loja no resto da página.
  cartao.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.stopPropagation(); // o Esc fecha só o cartão, não um menu da Loja junto
    fechar();
  });

  const raiz = host.attachShadow({ mode: "open" });
  raiz.append(el("style", {}, ESTILO), cartao);
  document.body.append(host);
  return host;
}

/**
 * Pergunta à API e, com Pergunta pendente, mostra o cartão. `aoResponder` roda quando a API aceitou
 * a resposta (o Perfil mudou: na PDP, o Selo é pedido de novo). Nunca rejeita.
 */
export async function perguntarAcerto(o: {
  base: string;
  visitante: string;
  cliente: string | undefined;
  tema: TemaDoWidget;
  aoResponder: () => void;
}): Promise<void> {
  const quem: { visitante: string; cliente?: string } = { visitante: o.visitante };
  if (o.cliente && CLIENTE.test(o.cliente)) quem.cliente = o.cliente;
  const pendente = await comPrazo((sinal) =>
    buscar<RespostaAcertoPendente>(`${o.base}/acerto/pendente?${new URLSearchParams(quem)}`, sinal),
  );
  if (!pendenteValido(pendente)) return;

  const url = `${o.base}/acerto`;
  const acao = (a: Pick<AcaoNoAcerto, "acao"> & { resposta?: OpcaoDeAcerto }) => ({
    ...quem,
    item: pendente.item,
    ...a,
  });
  const cartao = protegido(mostrarCartaoDeAcerto)(pendente, o.tema, (resposta) => {
    if (!resposta) return enviar(url, acao({ acao: "fechada" }));
    // `fetch` (não beacon) para saber quando a API gravou e o Perfil já mudou.
    postarTexto(url, acao({ acao: "respondida", resposta }))
      .then((r) => {
        if (r.ok) o.aoResponder();
      })
      .catch(() => {});
  });
  if (cartao) enviar(url, acao({ acao: "exibida" }));
}
