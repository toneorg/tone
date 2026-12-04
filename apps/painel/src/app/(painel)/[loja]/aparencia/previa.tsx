// Prévia ao vivo da Aparência (RF-804): o Botão e o Selo inline como o loader desenha na PDP
// (apps/loader/src/botao.ts, selo.ts) e o começo do Widget. Sem foto, swatch ou cor de pele: só o
// tema da Loja. O código "230" é o de um Tom de exemplo.
import type { AparenciaDaLoja } from "@tone/contracts";
import { buscarFonteGoogle } from "@tone/contracts/fontes-google";
import { type ChaveDeTexto, pilhaDeFonte, TEXTOS_PADRAO, urlDaFonteGoogle } from "@tone/contracts/tema";
import type { CSSProperties } from "react";

/** O que a prévia precisa; os textos vazios caem no padrão, como no loader e no Widget. */
export type Rascunho = Omit<AparenciaDaLoja, "textos"> & { textos: Partial<Record<ChaveDeTexto, string>> };

const textoDe = (r: Rascunho, chave: ChaveDeTexto) => r.textos[chave]?.trim() || TEXTOS_PADRAO[chave];

export function Previa({ r, urlApi }: { r: Rascunho; urlApi: string }) {
  // Só família do catálogo: enquanto a pessoa digita, a prévia não pede fonte que não existe.
  const google = buscarFonteGoogle(r.fonte_google?.trim() ?? "")?.familia ?? null;
  const fonte = pilhaDeFonte({ fonte: r.fonte?.trim() || null, fonte_google: google }, "inherit") ?? "inherit";
  // Igual ao CSS do Botão no loader: 48 px de altura, 600 16px, "por tone" ao lado.
  const botao: CSSProperties = {
    background: r.cor_primaria,
    color: r.cor_texto_primaria,
    borderRadius: r.raio_px,
    fontFamily: fonte,
  };
  const compra = (
    <div className="flex h-12 items-center justify-center rounded-md border border-input bg-background text-sm text-muted-foreground">
      Botão de compra da loja
    </div>
  );
  const botaoTone = (
    <div
      className="flex h-12 items-center justify-center px-5 text-base leading-tight font-semibold"
      style={botao}
      aria-hidden="true"
    >
      {textoDe(r, "botao")}
      <small className="ms-2 text-xs font-normal opacity-75">por tone</small>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* React 19 sobe a folha para o <head> e não repete a mesma URL. */}
      {google && <link rel="stylesheet" href={urlDaFonteGoogle(urlApi, google)} precedence="default" />}
      <figure className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4">
        <figcaption className="text-xs text-muted-foreground">Na página de produto</figcaption>
        {r.posicao === "antes" ? botaoTone : compra}
        {r.posicao === "antes" ? compra : botaoTone}
        <p className="flex min-h-9 items-center gap-2 text-sm" aria-hidden="true">
          {textoDe(r, "selo")}
          <b className="font-semibold underline underline-offset-4">230</b>
        </p>
      </figure>
      <figure className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4">
        <figcaption className="text-xs text-muted-foreground">No Widget</figcaption>
        <div
          className="flex flex-col gap-3 bg-background p-5 shadow-sm"
          style={{ borderRadius: r.raio_px, fontFamily: fonte }}
          aria-hidden="true"
        >
          <p className="text-xl leading-snug font-semibold">{textoDe(r, "titulo_inicio")}</p>
          <p className="text-sm text-muted-foreground">{textoDe(r, "lead_inicio")}</p>
          <div className="flex h-12 items-center justify-center text-base font-semibold" style={botao}>
            {textoDe(r, "botao_comecar")}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            No resultado: “{textoDe(r, "botao_carrinho")}” · por tone
          </p>
        </div>
      </figure>
    </div>
  );
}
