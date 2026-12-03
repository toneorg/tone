import type { Metadata } from "next";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { BotaoLinha, FormProduto } from "./controles.tsx";
import { FormImportacao } from "./form-importacao.tsx";

export const metadata: Metadata = { title: "Catálogo" };
// A importação (ação desta página) espera a API ler a loja: até `PRAZO_IMPORTACAO_MS` (55 s).
export const maxDuration = 60;

/**
 * Catálogo da Loja pelo Admin tone (RF-902, #31): importação, Linhas (ligar e desligar) e o
 * mapeamento produto → Linha, Variante → Tom. A Curadoria de cor de cada Tom é a #32.
 */
export default async function Catalogo({ params }: PageProps<"/[loja]/catalogo">) {
  const { loja } = await params;
  const api = await apiDaSessao();
  const [{ linhas, produtos }, { shopify }] = await Promise.all([
    lerOuSair(api.admin.catalogo(loja)),
    lerOuSair(api.admin.config(loja)),
  ]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Catálogo</h1>
        <p className="text-small text-graphite">
          Só o time tone vê esta seção. Linha nova chega desligada: ligue depois da Curadoria de cor.
        </p>
      </div>
      <FormImportacao loja={loja} comShopify={Boolean(shopify?.instalado && !shopify.reautorizar)} />

      <section aria-labelledby="linhas" className="flex flex-col gap-3">
        <h2 id="linhas" className="font-display text-2xl">
          Linhas
        </h2>
        {linhas.length === 0 ? (
          <p className="text-small text-graphite">Nenhuma Linha ainda. Importe o catálogo.</p>
        ) : (
          <ul className="divide-y divide-rule rounded-panel bg-surface shadow-raised">
            {linhas.map((l) => {
              const comCor = l.tons.filter((t) => t.com_cor).length;
              return (
                <li key={l.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-ui">
                      {l.marca} {l.nome}
                    </span>
                    <span className="text-caption text-graphite">
                      {l.ativa ? "Ligada" : "Desligada"} · {l.tons.length} Tons · {comCor} com Cor de referência
                    </span>
                  </div>
                  <BotaoLinha loja={loja} linha={l} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="produtos" className="flex flex-col gap-3">
        <h2 id="produtos" className="font-display text-2xl">
          Produtos
        </h2>
        {produtos.length === 0 ? (
          <p className="text-small text-graphite">Nenhum produto ainda.</p>
        ) : (
          <ul className="divide-y divide-rule rounded-panel bg-surface shadow-raised">
            {produtos.map((p) => (
              <li key={`${p.id}-${p.linha ?? ""}`}>
                <FormProduto loja={loja} produto={p} linhas={linhas} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
