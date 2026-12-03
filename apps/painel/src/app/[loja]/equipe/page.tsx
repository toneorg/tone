import type { Metadata } from "next";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { BotaoRemover } from "./botao-remover.tsx";
import { FormConvite } from "./form-convite.tsx";

export const metadata: Metadata = { title: "Equipe" };

const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" });

/** Equipe da Loja (RF-801): quem acessa o painel, convite e remoção. */
export default async function Equipe({ params }: PageProps<"/[loja]/equipe">) {
  const { loja } = await params;
  const { membros } = await lerOuSair((await apiDaSessao()).equipe(loja));

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Equipe</h1>
        <p className="text-small text-graphite">Quem da sua marca acessa o painel desta Loja.</p>
      </div>
      <FormConvite loja={loja} />
      <ul className="divide-y divide-rule rounded-panel bg-surface shadow-raised">
        {membros.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-ui">
                {m.email}
                {m.voce && <span className="text-graphite"> (você)</span>}
              </span>
              <span className="text-caption text-graphite">
                {m.ja_entrou ? `Na equipe desde ${data.format(new Date(m.desde))}` : "Convite ainda não aceito"}
              </span>
            </div>
            {!m.voce && <BotaoRemover loja={loja} conta={m.id} email={m.email} />}
          </li>
        ))}
      </ul>
    </>
  );
}
