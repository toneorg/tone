import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { CONTEUDO } from "@/componentes/estilos.ts";
import { NavLoja } from "@/componentes/nav-loja.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";

/** Uma Loja no painel. A API diz se a sessão abre esta Loja (senão, 404); cada rota confere de novo. */
export default async function LayoutLoja({ children, params }: LayoutProps<"/[loja]">) {
  const { loja: slug } = await params;
  const { loja, pode_trocar, admin } = await lerOuSair((await apiDaSessao()).loja(slug));

  return (
    <>
      <Cabecalho>
        <span className="truncate text-ui">{loja.nome}</span>
        {pode_trocar && (
          <Link href="/" className="min-h-11 content-center text-small text-accent-text underline underline-offset-4">
            Trocar de Loja
          </Link>
        )}
      </Cabecalho>
      <NavLoja loja={loja.slug} admin={admin} />
      <main className={CONTEUDO}>{children}</main>
    </>
  );
}
