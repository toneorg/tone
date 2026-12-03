import { SlugLoja } from "@tone/contracts";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { LinhasDaCuradoria } from "../../linhas-da-curadoria.tsx";

export const metadata: Metadata = { title: "Curadoria de cor da Loja" };

/** As Linhas de uma Loja na Curadoria de cor. */
export default async function CuradoriaDaLoja({ params }: PageProps<"/admin/curadoria/lojas/[loja]">) {
  const { loja: slug } = await params;
  if (!SlugLoja.safeParse(slug).success) notFound();
  const api = await apiDaSessao();
  const [{ linhas }, { loja }] = await lerOuSair(Promise.all([api.curadoria.linhas(slug), api.loja(slug)]));

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href="/admin/curadoria"
          className="min-h-11 content-center self-start text-small text-accent-text underline underline-offset-4"
        >
          Voltar à Curadoria de cor
        </Link>
        <h1 className="font-display text-4xl">{loja.nome}</h1>
        <p className="max-w-prose text-small text-graphite">
          Linhas do catálogo da Loja. Importar, mapear produtos e ligar Linhas fica no catálogo da Loja.
        </p>
      </div>
      <LinhasDaCuradoria linhas={linhas} vazio="A Loja ainda não tem Linhas. Importe o catálogo dela primeiro." />
    </>
  );
}
