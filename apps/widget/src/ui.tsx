// Peças comuns das telas. A moldura (barra com Voltar/Fechar, corpo que rola, ações fixas embaixo) e
// o título que recebe o foco vêm de toneorg/widget@542cd9e:journey/src/ui.tsx (`Shell`, `Title`).
// A barra mostra o produto da página (foto da Loja e nome da Linha) em toda tela: ela sabe sempre de
// qual base está falando.
import type { TomPublico } from "@tone/contracts";
import type { ProdutoDaPagina } from "@tone/contracts/mensagens";
import { type ComponentChildren, createContext } from "preact";
import { useContext, useEffect, useRef, useState } from "preact/hooks";

export const ID_TITULO = "tone-titulo";

/** O que vale para todas as telas: o produto da página e se a Loja mostra fotos das Âncoras (G37). */
export interface ContextoDoWidget {
  produto: ProdutoDaPagina | null;
  fotosDasAncoras: boolean;
}

export const Contexto = createContext<ContextoDoWidget>({ produto: null, fotosDasAncoras: false });
export const useContexto = () => useContext(Contexto);

// ── Ícones: um traço só (2 px, ao lado de texto 600), `currentColor` ─────────

const Icone = (props: { children: ComponentChildren; classe?: string }) => (
  <svg
    class={props.classe ?? "ico"}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {props.children}
  </svg>
);

export const IconeVoltar = () => (
  <Icone>
    <path d="M15 5l-7 7 7 7" />
  </Icone>
);
export const IconeFechar = () => (
  <Icone>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icone>
);
export const IconeSeguir = () => (
  <Icone classe="ico seguir">
    <path d="M9 5l7 7-7 7" />
  </Icone>
);
export const IconeBusca = () => (
  <Icone classe="ico busca">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </Icone>
);
export const IconeCheck = () => (
  <Icone classe="ico check">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icone>
);
/** Um frasco de base: o caminho "já uso uma base". */
export const IconeFrasco = () => (
  <Icone classe="ico grande">
    <path d="M9.5 3h5v4h-5z" />
    <path d="M8 7h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
    <path d="M6 13h12" />
  </Icone>
);
/** Balões de conversa: o caminho das perguntas. */
export const IconePerguntas = () => (
  <Icone classe="ico grande">
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h8A2.5 2.5 0 0 1 17 6.5v4a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 4 10.5z" />
    <path d="M20 10v4.5a2.5 2.5 0 0 1-2.5 2.5H17v3l-3.5-3H12" />
  </Icone>
);

// ── Fotos e cores ────────────────────────────────────────────────────────────

/**
 * A foto no tamanho certo: o CDN da Shopify (e o `/cdn/shop/` dos domínios das lojas) aceita
 * `width`; os outros ficam como estão.
 */
export function urlNoTamanho(url: string, largura: number): string {
  try {
    const u = new URL(url);
    if (u.hostname === "cdn.shopify.com" || u.pathname.startsWith("/cdn/shop/")) {
      u.searchParams.set("width", String(largura));
      return u.toString();
    }
  } catch {
    // URL estranha: fica como veio (a ponte já conferiu que é https)
  }
  return url;
}

/** Foto de produto (da Loja, ou da Âncora quando a Loja permite). Sem carregar, some. */
export function Foto(props: { url: string | null | undefined; tamanho: number; classe?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!props.url || falhou) return null;
  return (
    <img
      class={props.classe ? `foto ${props.classe}` : "foto"}
      src={urlNoTamanho(props.url, props.tamanho * 2)}
      width={props.tamanho}
      height={props.tamanho}
      alt=""
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      onError={() => setFalhou(true)}
    />
  );
}

/** A cor do Tom do produto (Cor de referência ou foto do swatch). Nunca uma cor de pele. */
export function Swatch(props: { tom: Pick<TomPublico, "hex" | "swatch_url">; tamanho?: "p" | "m" | "g" | "xg" }) {
  const classe = `swatch ${props.tamanho ?? "m"}`;
  if (props.tom.hex) return <span class={classe} style={{ background: props.tom.hex }} aria-hidden="true" />;
  if (props.tom.swatch_url) return <img class={classe} src={props.tom.swatch_url} alt="" loading="lazy" />;
  return <span class={`${classe} vazio`} aria-hidden="true" />;
}

/**
 * Uma fileira das cores da Linha, da mais clara à mais escura (até `max`, espalhadas pela gama): a
 * assinatura visual da base na busca da Âncora.
 */
export function Bolinhas(props: { tons: Pick<TomPublico, "id" | "hex" | "swatch_url">[]; max?: number }) {
  // Nem toda marca publica os Tons em ordem: as com cor vão da mais clara à mais escura.
  const com = props.tons
    .filter((t) => t.hex || t.swatch_url)
    .map((t, i) => ({ t, i, luz: t.hex ? luminancia(t.hex) : null }))
    .sort((a, b) => (a.luz === null || b.luz === null ? a.i - b.i : b.luz - a.luz))
    .map((x) => x.t);
  const max = props.max ?? 6;
  const escolhidos =
    com.length <= max
      ? com
      : Array.from({ length: max }, (_, i) => com[Math.round((i * (com.length - 1)) / (max - 1))] as (typeof com)[0]);
  if (escolhidos.length === 0) return null;
  return (
    <span class="bolinhas" aria-hidden="true">
      {escolhidos.map((t) => (
        <Swatch key={t.id} tom={t} tamanho="p" />
      ))}
    </span>
  );
}

/** Luminância relativa de `#rrggbb` (0 a 1), só para ordenar as cores de uma Linha. */
function luminancia(hex: string): number {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  if (Number.isNaN(n)) return 0;
  const canal = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

/** Nome de um Tom para ler em voz alta e na tela: "230 Bege médio". Nome igual ao código sai uma vez só. */
export function nomeDoTom(t: Pick<TomPublico, "codigo" | "nome">): string {
  const nome = nomeProprio(t);
  return nome ? `${t.codigo} ${nome}` : t.codigo;
}

/** O nome do Tom quando a marca dá um nome além do código ("Magnólia"); senão, `null`. */
export function nomeProprio(t: Pick<TomPublico, "codigo" | "nome">): string | null {
  const nome = t.nome?.trim();
  return nome && nome.toLowerCase() !== t.codigo.trim().toLowerCase() ? nome : null;
}

// ── Moldura ──────────────────────────────────────────────────────────────────

/** A janela entra uma vez só, ao abrir; entre um passo e outro ela fica e só o conteúdo troca. */
let janelaJaEntrou = false;

/**
 * A janela do Widget: gaveta inferior no celular, modal central a partir de 640 px (RF-206, só CSS).
 * `altura="cheia"` nos passos com teclado ou lista longa (busca, Tons, Quiz, resultado): o campo fica
 * no alto, longe do teclado do iOS, e a gaveta não muda de tamanho a cada passo. O iframe cobre a
 * página da Loja; o fundo escurecido fecha ao toque, como o Esc.
 */
export function Moldura(props: {
  aoVoltar?: () => void;
  aoFechar: () => void;
  altura?: "auto" | "cheia";
  progresso?: { atual: number; total: number };
  acoes?: ComponentChildren;
  children: ComponentChildren;
}) {
  const { produto } = useContexto();
  const p = props.progresso;
  const [entrando] = useState(() => !janelaJaEntrou);
  useEffect(() => {
    janelaJaEntrou = true;
  }, []);
  return (
    <>
      <div class={entrando ? "fundo entrando" : "fundo"} aria-hidden="true" onClick={props.aoFechar} />
      <div
        class={entrando ? "janela entrando" : "janela"}
        data-altura={props.altura ?? "auto"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ID_TITULO}
      >
        <header class="barra">
          {props.aoVoltar ? (
            <button class="icone" type="button" onClick={props.aoVoltar} aria-label="Voltar">
              <IconeVoltar />
            </button>
          ) : (
            <span class="icone-vazio" />
          )}
          {produto ? (
            <span class="produto">
              <Foto url={produto.imagem} tamanho={28} classe="mini" />
              <span class="produto-nome">{produto.nome}</span>
            </span>
          ) : (
            <span />
          )}
          <button class="icone" type="button" onClick={props.aoFechar} aria-label="Fechar">
            <IconeFechar />
          </button>
        </header>
        {p ? (
          <div
            class="progresso"
            role="progressbar"
            aria-label="Perguntas respondidas"
            aria-valuemin={1}
            aria-valuemax={p.total}
            aria-valuenow={p.atual}
            aria-valuetext={`Pergunta ${p.atual} de ${p.total}`}
          >
            {Array.from({ length: p.total }, (_, i) => (
              <i key={i} class={i < p.atual ? "feito" : undefined} />
            ))}
          </div>
        ) : null}
        <div class="corpo">{props.children}</div>
        {props.acoes ? <div class="acoes">{props.acoes}</div> : null}
        <p class="selo-tone">
          por <span lang="en">tone</span>
        </p>
      </div>
    </>
  );
}

/** Título da tela; recebe o foco ao aparecer, para o leitor de tela anunciar o passo novo. */
export function Titulo(props: { children: ComponentChildren }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const focar = () => ref.current?.focus({ preventScroll: true });
    focar();
    // Se o iframe ainda não tinha foco (o WebKit ignora `focus()` aí), foca quando ele ganhar.
    const aoGanharFoco = () => {
      if (document.activeElement === document.body) focar();
    };
    window.addEventListener("focus", aoGanharFoco);
    return () => window.removeEventListener("focus", aoGanharFoco);
  }, []);
  return (
    <h1 id={ID_TITULO} ref={ref} tabIndex={-1}>
      {props.children}
    </h1>
  );
}

export function Carregando(props: { texto: string }) {
  return (
    <div class="carregando" role="status">
      <span class="pontos" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <p>{props.texto}</p>
    </div>
  );
}
