import type { Metadata } from "next";
import { FormEntrar } from "./form-entrar.tsx";
import { SessaoDoLink } from "./sessao-do-link.tsx";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const { erro } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-2">
        <p className="text-caption uppercase tracking-wider text-graphite">tone</p>
        <h1 className="font-display text-4xl">Painel da Loja</h1>
        <p className="text-small text-graphite">Entre com o e-mail em que você recebeu o convite.</p>
      </div>
      {erro === "link" && (
        <p role="alert" className="text-small text-alert">
          Esse link venceu ou já foi usado. Peça outro abaixo.
        </p>
      )}
      <SessaoDoLink />
      <FormEntrar />
    </main>
  );
}
