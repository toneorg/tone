import Link from "next/link";
import type { ReactNode } from "react";

/** Barra do topo: marca, o que a página passar (Loja e troca de Loja) e "Sair". */
export function Cabecalho({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b border-rule bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="font-display text-2xl leading-none">
          tone
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
        <form action="/sair" method="post">
          <button type="submit" className="min-h-11 px-2 text-ui text-graphite hover:text-ink">
            Sair
          </button>
        </form>
      </div>
    </header>
  );
}
