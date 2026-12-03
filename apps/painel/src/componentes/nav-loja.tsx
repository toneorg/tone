"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Seções da Loja no painel. #28 (Resultados), #29 (Tons e âncoras) e #30 (Aparência e instalação)
 * entram nesta lista, cada uma com a sua pasta em `app/[loja]/`. `admin`: só para o Admin tone (#31).
 */
const SECOES: readonly { caminho: string; nome: string; admin?: true }[] = [
  { caminho: "resultados", nome: "Resultados" },
  { caminho: "tons-e-ancoras", nome: "Tons e âncoras" },
  { caminho: "aparencia", nome: "Aparência e instalação" },
  { caminho: "equipe", nome: "Equipe" },
  { caminho: "configuracao", nome: "Configuração", admin: true },
  { caminho: "catalogo", nome: "Catálogo", admin: true },
];

export function NavLoja({ loja, admin }: { loja: string; admin: boolean }) {
  const atual = usePathname();
  return (
    <nav aria-label="Seções da Loja" className="border-b border-rule bg-surface">
      <ul className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 sm:px-4">
        {SECOES.filter((s) => admin || !s.admin).map((s) => {
          const href = `/${loja}/${s.caminho}` as Route;
          const ativa = atual === href || atual.startsWith(`${href}/`);
          return (
            <li key={s.caminho}>
              <Link
                href={href}
                aria-current={ativa ? "page" : undefined}
                className={`flex min-h-11 items-center border-b-2 px-3 text-ui ${
                  ativa ? "border-accent text-ink" : "border-transparent text-graphite hover:text-ink"
                }`}
              >
                {s.nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
