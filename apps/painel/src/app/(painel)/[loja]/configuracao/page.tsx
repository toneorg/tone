import type { RespostaConfigDaLoja } from "@tone/contracts";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { caminhoDaSecao } from "@/lib/navegacao.ts";
import { FormConfig } from "./form-config.tsx";

export const metadata: Metadata = { title: "Configuração" };

/** Configuração da Loja pelo Admin tone (RF-901, #31): script, Grupo de controle, Faixa e status. */
export default async function Configuracao({ params }: PageProps<"/[loja]/configuracao">) {
  const { loja } = await params;
  const resposta = await lerOuSair((await apiDaSessao()).admin.config(loja));

  return (
    <PaginaDaLoja slug={loja} secao="configuracao">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <FormConfig loja={loja} config={resposta.config} />
        <Script loja={loja} resposta={resposta} />
      </div>
    </PaginaDaLoja>
  );
}

/** Como o script entra na loja, e o atalho para o que falta antes de publicar. */
function Script({ loja, resposta }: { loja: string; resposta: RespostaConfigDaLoja }) {
  const { shopify, script } = resposta;
  return (
    <aside aria-label="Instalação do script" className="flex flex-col gap-4 text-sm lg:sticky lg:top-20 lg:self-start">
      <h2 className="font-semibold">Instalação do script</h2>
      {shopify ? (
        <p className="text-muted-foreground">
          App Shopify em <span className="text-foreground">{shopify.shop}</span>:{" "}
          {!shopify.instalado
            ? "desinstalado"
            : shopify.reautorizar
              ? "precisa ser aberto de novo pelo Lojista"
              : "instalado"}
          . Na Shopify, o script entra pelo app embed do tema.
        </p>
      ) : script ? (
        <>
          <p className="text-muted-foreground">Fora da Shopify, a tone cola no tema da loja:</p>
          <pre className="rounded-md border bg-muted px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap select-all">
            <code>{`<script async src="${script}"></script>`}</code>
          </pre>
        </>
      ) : (
        <p className="text-muted-foreground">A API ainda não tem URL pública: o script aparece aqui quando tiver.</p>
      )}
      <p className="border-t pt-4 text-muted-foreground">
        O que falta antes de publicar está na{" "}
        <Link
          href={caminhoDaSecao(loja, "") as Route}
          className="font-medium text-marca underline underline-offset-4 hover:no-underline"
        >
          Visão geral
        </Link>
        .
      </p>
    </aside>
  );
}
