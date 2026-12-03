import Link from "next/link";
import type { ReactNode } from "react";
import { Cabecalho } from "@/componentes/cabecalho.tsx";
import { CONTEUDO } from "@/componentes/estilos.ts";

/** Curadoria de cor do Admin tone (#32). Quem decide o acesso é a API (Lojista: página não encontrada). */
export default function LayoutCuradoria({ children }: { children: ReactNode }) {
  return (
    <>
      <Cabecalho>
        <Link href="/admin/curadoria" className="min-h-11 content-center truncate text-ui">
          Curadoria de cor
        </Link>
      </Cabecalho>
      <main className={CONTEUDO}>{children}</main>
    </>
  );
}
