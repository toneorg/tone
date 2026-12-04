import type { Metadata } from "next";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { TonsEAncoras } from "./secoes.tsx";

export const metadata: Metadata = { title: "Tons e âncoras" };

/** Tons e âncoras da Loja (RF-803): Tons mais recomendados, rupturas, Sem tom e Âncoras citadas. */
export default async function PaginaTonsEAncoras({ params }: PageProps<"/[loja]/tons-e-ancoras">) {
  const { loja } = await params;
  const api = await apiDaSessao();
  const [tons, ancoras] = await Promise.all([lerOuSair(api.tons(loja)), lerOuSair(api.ancoras(loja))]);
  return (
    <PaginaDaLoja slug={loja} secao="tons-e-ancoras">
      <TonsEAncoras tons={tons} ancoras={ancoras} />
    </PaginaDaLoja>
  );
}
