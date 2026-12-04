import { MINIMO_POR_CELULA } from "@tone/contracts";
import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Script from "next/script";
import { AvisoDeAmostra, Passos } from "@/componentes/blocos.tsx";
import { Alert, AlertDescription } from "@/componentes/ui/alert.tsx";
import type { PassoDoOnboarding } from "@/lib/onboarding.ts";
import { FormEntrar } from "./form-entrar.tsx";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entre no painel da tone com o e-mail do convite: um link chega por e-mail, sem senha.",
};

/** Os passos do Onboarding como aparecem na Visão geral da Loja (só ilustração: sem números, sem links). */
const PASSOS: PassoDoOnboarding[] = [
  { titulo: "Importar o catálogo", detalhe: "", feito: true },
  { titulo: "Mapear produtos e Variantes", detalhe: "", feito: true },
  { titulo: "Fazer a Curadoria de cor", detalhe: "", feito: true },
  { titulo: "Instalar o app tone na Shopify", detalhe: "", feito: false },
  { titulo: "Publicar a Loja", detalhe: "", feito: false },
];

/** O que vale saber antes de entrar; os números seguem a regra das 20 Clientes (RF-805). */
const FATOS = [
  { rotulo: "Entrada", valor: "Link por e-mail" },
  { rotulo: "Números", valor: `A partir de ${MINIMO_POR_CELULA} Clientes` },
  { rotulo: "Acesso", valor: "Só a sua Loja" },
] as const;

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { erro } = await searchParams;
  return (
    <>
      <header className="nav fixed inset-x-0 top-0 z-10 bg-background/90 backdrop-blur">
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <a
            href="#entrar-titulo"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
          >
            Pular para o formulário
          </a>
          <span className="text-base font-semibold tracking-tight">tone</span>
          <span className="text-sm text-muted-foreground">Painel da Loja</span>
        </div>
      </header>
      <main>
        <section className="hero flex min-h-svh pt-20 pb-6 lg:pt-24 lg:pb-8" data-enter aria-labelledby="entrar-titulo">
          <div className="wrap flex">
            <div className="hero-text grid w-full grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-10 lg:col-span-5">
                <div className="flex flex-col gap-6 lg:max-w-md">
                  <div className="flex flex-col gap-3">
                    <h1 id="entrar-titulo" className="font-display text-4xl leading-tight font-medium text-balance">
                      Painel da Loja
                    </h1>
                    <p className="text-pretty text-muted-foreground">
                      Resultados contra o Grupo de controle, os Tons mais recomendados e a instalação do Botão. Entre
                      com o e-mail do convite: a tone manda um link, sem senha.
                    </p>
                  </div>
                  {erro === "link" && (
                    <Alert variant="destructive">
                      <TriangleAlert aria-hidden="true" />
                      <AlertDescription>Esse link venceu ou já foi usado. Peça outro abaixo.</AlertDescription>
                    </Alert>
                  )}
                  <FormEntrar />
                </div>
                <dl className="hidden grid-cols-3 gap-4 border-t pt-4 text-sm lg:grid">
                  {FATOS.map((f) => (
                    <div key={f.rotulo} className="flex flex-col gap-0.5">
                      <dt className="text-muted-foreground">{f.rotulo}</dt>
                      <dd className="font-medium">{f.valor}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <Previa />
            </div>
          </div>
        </section>
      </main>
      <Script src="/assets/moments/moments.js" type="module" strategy="afterInteractive" />
    </>
  );
}

/**
 * Um recorte da Visão geral, para quem chega saber o que vai encontrar. A luz que segue o ponteiro é o
 * momento `cursor-spotlight` do kit da skill design-taste-frontend (public/assets/moments).
 */
function Previa() {
  return (
    <div
      className="frame-entrar flex items-center rounded-xl border bg-muted p-4 sm:p-8 lg:col-span-7"
      data-moment="cursor-spotlight"
      data-moment-opts='{"rest": [0.78, 0.22], "radius": 420}'
      aria-hidden="true"
    >
      <div className="flex w-full flex-col gap-4 rounded-lg border bg-background p-4 shadow-sm">
        <span className="text-sm font-medium">Visão geral</span>
        <Passos passos={PASSOS} rotulo="Andamento do Onboarding" compacto />
        {/* No celular a prévia fica só com os passos, para a tela de entrar caber numa tela. */}
        <div className="hidden sm:block">
          <AvisoDeAmostra compacto />
        </div>
      </div>
    </div>
  );
}
