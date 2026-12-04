import { lerLoja } from "@/lib/api.ts";

/** Uma Loja no painel. A API diz se a sessão abre esta Loja (senão, 404); cada rota confere de novo. */
export default async function LayoutLoja({ children, params }: LayoutProps<"/[loja]">) {
  await lerLoja((await params).loja);
  return children;
}
