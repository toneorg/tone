import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { NavLoja } from "@/componentes/nav-loja.tsx";
import { lojasDaSessao } from "@/lib/api.ts";

/** Uma Loja no painel. Só abre Loja que a API lista para a sessão; as rotas da API conferem de novo. */
export default async function LayoutLoja({ children, params }: LayoutProps<"/[loja]">) {
  const { loja: slug } = await params;
  const { admin, lojas } = await lojasDaSessao();
  const loja = lojas.find((l) => l.slug === slug);
  if (!loja) notFound();

  return (
    <>
      <Cabecalho>
        <span className="truncate text-ui">{loja.nome}</span>
        {(admin || lojas.length > 1) && (
          <Link href="/" className="min-h-11 content-center text-small text-accent-text underline underline-offset-4">
            Trocar de Loja
          </Link>
        )}
      </Cabecalho>
      <NavLoja loja={loja.slug} />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}
