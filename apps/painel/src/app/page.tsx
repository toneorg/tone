import type { LojaDoAdmin, StatusLoja } from "@tone/contracts";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormNovaLoja } from "@/componentes/admin/form-nova-loja.tsx";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { CONTEUDO } from "@/componentes/estilos.ts";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

const CARTAO = "flex min-h-11 flex-col gap-1 rounded-panel bg-surface p-5 shadow-raised hover:bg-sunken";

/** Entrada do painel: com uma Loja, abre ela; com várias, escolhe. O Admin tone vê todas e cria Lojas (#31). */
export default async function Inicio() {
  const api = await apiDaSessao();
  const { admin, lojas } = await lerOuSair(api.lojas());
  const [unica] = lojas;
  if (!admin && lojas.length === 1 && unica) redirect(`/${unica.slug}`);

  return (
    <>
      <Cabecalho />
      <main className={CONTEUDO}>
        {admin ? (
          <Admin {...(await lerOuSair(api.admin.lojas()))} />
        ) : (
          <>
            <h1 className="font-display text-4xl">Suas Lojas</h1>
            {lojas.length === 0 ? (
              <p className="max-w-prose text-small text-graphite">
                Sua conta ainda não está na equipe de nenhuma Loja. Peça a quem já usa o painel da sua marca para
                convidar você, ou fale com o time tone.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {lojas.map((l) => (
                  <li key={l.slug}>
                    <Link href={`/${l.slug}`} className={CARTAO}>
                      <span className="text-ui">{l.nome}</span>
                      <span className="text-caption text-graphite">
                        {l.slug} · {ROTULO_STATUS[l.status]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  );
}

const ORDEM_DO_RESUMO: StatusLoja[] = ["ativa", "onboarding", "pausada", "encerrada"];

/** Todas as Lojas para o Admin tone (RF-901). O resumo deixa a Loja de demonstração de fora. */
function Admin({ lojas, resumo }: { lojas: LojaDoAdmin[]; resumo: Record<StatusLoja, number> }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Todas as Lojas</h1>
        <p className="text-small text-graphite">
          {ORDEM_DO_RESUMO.filter((s) => resumo[s] > 0)
            .map((s) => `${resumo[s]} ${ROTULO_STATUS[s].toLowerCase()}`)
            .join(" · ") || "Nenhuma Loja ainda"}{" "}
          (sem contar a demonstração)
        </p>
      </div>
      <Link
        href="/admin/curadoria"
        className="min-h-11 content-center self-start text-small text-accent-text underline underline-offset-4"
      >
        Curadoria de cor e Biblioteca de âncoras
      </Link>
      <ul className="grid gap-3 sm:grid-cols-2">
        {lojas.map((l) => (
          <li key={l.slug}>
            <Link href={`/${l.slug}`} className={CARTAO}>
              <span className="text-ui">
                {l.nome}
                {l.demo && <span className="text-graphite"> (demonstração)</span>}
              </span>
              <span className="text-caption text-graphite">
                {l.slug} · {ROTULO_STATUS[l.status]} · Grupo de controle {l.controle_pct}% · Faixa {l.faixa}
              </span>
              <span className="text-caption text-graphite">
                {l.produtos_no_ar === 0
                  ? "Nenhum produto com Botão"
                  : `${l.produtos_no_ar} ${l.produtos_no_ar === 1 ? "produto" : "produtos"} com Botão`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <FormNovaLoja />
    </>
  );
}
