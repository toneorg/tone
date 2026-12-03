import { redirect } from "next/navigation";

/** A Loja abre em Resultados (#28). */
export default async function Loja({ params }: PageProps<"/[loja]">) {
  const { loja } = await params;
  redirect(`/${loja}/resultados`);
}
