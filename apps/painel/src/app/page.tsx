import Link from "next/link";
import { redirect } from "next/navigation";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { CONTEUDO } from "@/componentes/estilos.ts";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

/** Entrada do painel: com uma Loja, abre ela; com várias (ou Admin tone), escolhe. */
export default async function Inicio() {
  const { admin, lojas } = await lerOuSair((await apiDaSessao()).lojas());
  const [unica] = lojas;
  if (!admin && lojas.length === 1 && unica) redirect(`/${unica.slug}`);

  return (
    <>
      <Cabecalho />
      <main className={CONTEUDO}>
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
                    {l.slug} · {ROTULO_STATUS[l.status]}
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
