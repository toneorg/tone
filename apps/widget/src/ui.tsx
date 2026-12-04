// Peças comuns das telas. A moldura (barra com Voltar/Fechar, corpo que rola, ações fixas embaixo) e
// o título que recebe o foco vêm de toneorg/widget@542cd9e:journey/src/ui.tsx (`Shell`, `Title`).
import type { TomPublico } from "@tone/contracts";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

export const ID_TITULO = "tone-titulo";

const IconeVoltar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

const IconeFechar = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
  </svg>
);

/**
 * A janela do Widget: modal central no desktop, gaveta inferior no mobile (RF-206, só CSS). O iframe
 * cobre a página da Loja; o fundo escurecido fecha ao toque, como o Esc.
 */
export function Moldura(props: {
  aoVoltar?: () => void;
  aoFechar: () => void;
  passo?: string;
  acoes?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <>
      <div class="fundo" aria-hidden="true" onClick={props.aoFechar} />
      <div class="janela" role="dialog" aria-modal="true" aria-labelledby={ID_TITULO}>
        <header class="barra">
          {props.aoVoltar ? (
            <button class="icone" type="button" onClick={props.aoVoltar} aria-label="Voltar">
              <IconeVoltar />
            </button>
          ) : (
            <span class="icone-vazio" />
          )}
          {props.passo ? <span class="passo">{props.passo}</span> : null}
          <button class="icone" type="button" onClick={props.aoFechar} aria-label="Fechar">
            <IconeFechar />
          </button>
        </header>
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

/** A cor do Tom do produto (Cor de referência ou foto do swatch). Nunca uma cor de pele. */
export function Swatch(props: { tom: Pick<TomPublico, "hex" | "swatch_url">; grande?: boolean }) {
  const classe = props.grande ? "swatch grande" : "swatch";
  if (props.tom.hex) return <span class={classe} style={{ background: props.tom.hex }} aria-hidden="true" />;
  if (props.tom.swatch_url) return <img class={classe} src={props.tom.swatch_url} alt="" loading="lazy" />;
  return <span class={`${classe} vazio`} aria-hidden="true" />;
}

/** Nome de um Tom para ler em voz alta e na tela: "230 Bege médio". Nome igual ao código sai uma vez só. */
export function nomeDoTom(t: Pick<TomPublico, "codigo" | "nome">): string {
  const nome = t.nome?.trim();
  return nome && nome.toLowerCase() !== t.codigo.trim().toLowerCase() ? `${t.codigo} ${nome}` : t.codigo;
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
