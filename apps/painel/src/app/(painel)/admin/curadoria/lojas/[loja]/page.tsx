import { SlugLoja } from "@tone/contracts";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pagina } from "@/componentes/casca/pagina.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { caminhoDaCuradoria, caminhoDaSecao } from "@/lib/navegacao.ts";
import { LinhasDaCuradoria } from "../../linhas-da-curadoria.tsx";

export const metadata: Metadata = { title: "Curadoria de cor da Loja" };

/** As Linhas de uma Loja na Curadoria de cor. */
export default async function CuradoriaDaLoja({ params }: PageProps<"/admin/curadoria/lojas/[loja]">) {
  const { loja: slug } = await params;
  if (!SlugLoja.safeParse(slug).success) notFound();
  const api = await apiDaSessao();
  const [{ linhas }, { loja }] = await lerOuSair(Promise.all([api.curadoria.linhas(slug), api.loja(slug)]));

  return (
    <Pagina
      trilha={[
        { nome: "Admin tone" },
        { nome: "Curadoria de cor", href: caminhoDaCuradoria("lojas") },
        { nome: loja.nome },
      ]}
      titulo={loja.nome}
      descricao="As Linhas do catálogo da Loja. Importar, mapear produtos e ligar Linhas fica no Catálogo da Loja."
      acoes={
        <Button asChild variant="outline">
          <Link href={caminhoDaSecao(slug, "catalogo") as Route}>Abrir Catálogo</Link>
        </Button>
      }
    >
      <LinhasDaCuradoria linhas={linhas} vazio="A Loja ainda não tem Linhas. Importe o catálogo dela primeiro." />
    </Pagina>
  );
}
