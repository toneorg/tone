import type { RespostaConfigDaLoja } from "@tone/contracts";
import type { Metadata } from "next";
import Link from "next/link";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { FormConfig } from "./form-config.tsx";

export const metadata: Metadata = { title: "Configuração" };

/** Configuração da Loja pelo Admin tone (RF-901, #31): script, Grupo de controle, Faixa e status. */
export default async function Configuracao({ params }: PageProps<"/[loja]/configuracao">) {
  const { loja } = await params;
  const resposta = await lerOuSair((await apiDaSessao()).admin.config(loja));

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Configuração</h1>
        <p className="text-small text-graphite">Só o time tone vê esta seção.</p>
      </div>
      <Situacao loja={loja} resposta={resposta} />
      <FormConfig loja={loja} config={resposta.config} />
    </>
  );
}

/** O que falta para a Loja ter Botão no ar, e como o script entra na loja. */
function Situacao({ loja, resposta }: { loja: string; resposta: RespostaConfigDaLoja }) {
  const { catalogo: c, shopify, script } = resposta;
  const passos = [
    { feito: c.produtos > 0, texto: `${c.produtos} produtos importados, ${c.linhas} Linhas, ${c.tons} Tons` },
    {
      feito: c.variantes > 0 && c.variantes_mapeadas === c.variantes,
      texto: `${c.variantes_mapeadas} de ${c.variantes} Variantes com Tom`,
    },
    {
      feito: c.tons > 0 && c.tons_com_cor === c.tons,
      texto: `${c.tons_com_cor} de ${c.tons} Tons com Cor de referência`,
    },
    { feito: c.linhas_ativas > 0, texto: `${c.linhas_ativas} de ${c.linhas} Linhas ligadas` },
    { feito: c.produtos_no_ar > 0, texto: `${c.produtos_no_ar} produtos com Botão` },
  ];
  return (
    <section aria-labelledby="situacao" className="flex flex-col gap-3 rounded-panel bg-surface p-5 shadow-raised">
      <h2 id="situacao" className="text-ui">
        Antes de publicar
      </h2>
      <ul className="flex flex-col gap-1 text-small">
        {passos.map((p) => (
          <li key={p.texto} className={p.feito ? "text-ink" : "text-graphite"}>
            <span aria-hidden="true">{p.feito ? "✓ " : "· "}</span>
            <span className="sr-only">{p.feito ? "Feito: " : "Falta: "}</span>
            {p.texto}
          </li>
        ))}
      </ul>
      <p className="text-small">
        <Link href={`/${loja}/catalogo`} className="text-accent-text underline underline-offset-4">
          Abrir o Catálogo
        </Link>
      </p>
      {shopify ? (
        <p className="text-small text-graphite">
          App Shopify: {shopify.shop} ·{" "}
          {!shopify.instalado
            ? "desinstalado"
            : shopify.reautorizar
              ? "precisa ser aberto de novo pelo Lojista"
              : "instalado"}
          . Na Shopify, o script entra pelo app embed do tema.
        </p>
      ) : (
        script && (
          <div className="flex flex-col gap-1">
            <p className="text-small text-graphite">Fora da Shopify, a tone cola no tema da loja:</p>
            <code className="overflow-x-auto rounded-input bg-sunken px-3 py-2 font-mono text-caption">
              {`<script async src="${script}"></script>`}
            </code>
          </div>
        )
      )}
    </section>
  );
}
