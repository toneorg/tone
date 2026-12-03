import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";
import { LinhasDaCuradoria } from "./linhas-da-curadoria.tsx";

export const metadata: Metadata = { title: "Curadoria de cor" };

/** Entrada da Curadoria de cor (RF-903, RF-904): a Biblioteca de âncoras e as Linhas de cada Loja. */
export default async function Curadoria() {
  const api = await apiDaSessao();
  const { admin, lojas } = await lerOuSair(api.lojas());
  if (!admin) notFound();
  const { linhas } = await lerOuSair(api.curadoria.biblioteca());

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Curadoria de cor</h1>
        <p className="max-w-prose text-small text-graphite">
          Cor de referência, Profundidade e Subtom de cada Tom. O que você salva vale já na próxima Recomendação.
        </p>
      </div>
      <section aria-labelledby="biblioteca" className="flex flex-col gap-3">
        <h2 id="biblioteca" className="text-ui">
          Biblioteca de âncoras
        </h2>
        <p className="max-w-prose text-small text-graphite">
          Linhas de outras marcas que a Cliente pode citar como Âncora. Linha desligada não aparece no Widget, e uma
          nova carga da semente (<code>pnpm db:ancoras</code>) só reescreve os Tons das Linhas desligadas.
        </p>
        <LinhasDaCuradoria
          linhas={linhas}
          vazio="A Biblioteca ainda está vazia. Carregue a semente com pnpm db:ancoras."
        />
      </section>
      <section aria-labelledby="lojas" className="flex flex-col gap-3">
        <h2 id="lojas" className="text-ui">
          Linhas das Lojas
        </h2>
        {lojas.length === 0 ? (
          <p className="text-small text-graphite">Nenhuma Loja ainda.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {lojas.map((l) => (
              <li key={l.slug}>
                <Link
                  href={`/admin/curadoria/lojas/${l.slug}`}
                  className="flex min-h-11 flex-col gap-1 rounded-panel bg-surface p-5 shadow-raised hover:bg-sunken"
                >
                  <span className="text-ui">{l.nome}</span>
                  <span className="text-caption text-graphite">
                    {l.slug} · {ROTULO_STATUS[l.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
