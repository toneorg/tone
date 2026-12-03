import Link from "next/link";
import { redirect } from "next/navigation";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { lojasDaSessao } from "@/lib/api.ts";

const STATUS = { onboarding: "Em Onboarding", ativa: "Ativa", pausada: "Pausada", encerrada: "Encerrada" } as const;

/** Entrada do painel: com uma Loja, abre ela; com várias (ou Admin tone), escolhe. */
export default async function Inicio() {
  const { admin, lojas } = await lojasDaSessao();
  const [unica] = lojas;
  if (!admin && lojas.length === 1 && unica) redirect(`/${unica.slug}`);

  return (
    <>
      <Cabecalho />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
        <h1 className="font-display text-4xl">{admin ? "Todas as Lojas" : "Suas Lojas"}</h1>
        {lojas.length === 0 ? (
          <p className="max-w-prose text-small text-graphite">
            Sua conta ainda não está na equipe de nenhuma Loja. Peça a quem já usa o painel da sua marca para convidar
            você, ou fale com o time tone.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {lojas.map((l) => (
              <li key={l.slug}>
                <Link
                  href={`/${l.slug}`}
                  className="flex min-h-11 flex-col gap-1 rounded-panel bg-surface p-5 shadow-raised hover:bg-sunken"
                >
                  <span className="text-ui">{l.nome}</span>
                  <span className="text-caption text-graphite">
                    {l.slug} · {STATUS[l.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
