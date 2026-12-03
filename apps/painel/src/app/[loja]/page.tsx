import { redirect } from "next/navigation";

/** Abre a primeira seção da Loja. Quando Resultados (#28) existir, a Loja abre nele. */
export default async function Loja({ params }: PageProps<"/[loja]">) {
  const { loja } = await params;
  redirect(`/${loja}/equipe`);
}
