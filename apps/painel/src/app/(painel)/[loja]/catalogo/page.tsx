import { Package, Rows3 } from "lucide-react";
import type { Metadata } from "next";
import { Abas } from "@/componentes/abas.tsx";
import { Vazio } from "@/componentes/blocos.tsx";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { TabsContent } from "@/componentes/ui/tabs.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { abaDaUrl } from "@/lib/navegacao.ts";
import { BotaoLinha, FormProduto } from "./controles.tsx";
import { FormImportacao } from "./form-importacao.tsx";

export const metadata: Metadata = { title: "Catálogo" };
// A importação (ação desta página) espera a API ler a loja: até `PRAZO_IMPORTACAO_MS` (55 s).
export const maxDuration = 60;

/**
 * Catálogo da Loja pelo Admin tone (RF-902, #31): importação, Linhas (ligar e desligar) e o
 * mapeamento produto → Linha, Variante → Tom. A Curadoria de cor de cada Tom é a #32.
 */
export default async function Catalogo({ params, searchParams }: PageProps<"/[loja]/catalogo">) {
  const { loja } = await params;
  const { aba } = await searchParams;
  const api = await apiDaSessao();
  const [{ linhas, produtos }, { shopify }] = await Promise.all([
    lerOuSair(api.admin.catalogo(loja)),
    lerOuSair(api.admin.config(loja)),
  ]);
  const importar = <FormImportacao loja={loja} comShopify={Boolean(shopify?.instalado && !shopify.reautorizar)} />;

  if (linhas.length === 0 && produtos.length === 0) {
    return (
      <PaginaDaLoja slug={loja} secao="catalogo">
        <Vazio icone={Package} titulo="Nenhum produto importado ainda" acao={importar}>
          Importe o catálogo pela URL da loja ou pelo app Shopify. As bases viram Linhas (desligadas) e os produtos
          aparecem aqui para mapear.
        </Vazio>
      </PaginaDaLoja>
    );
  }

  return (
    <PaginaDaLoja slug={loja} secao="catalogo" acoes={importar}>
      <Abas
        inicial={abaDaUrl("catalogo", aba)}
        rotulo="Partes do Catálogo"
        abas={[
          { valor: "linhas", rotulo: `Linhas (${linhas.length})` },
          { valor: "produtos", rotulo: `Produtos (${produtos.length})` },
        ]}
      >
        <TabsContent value="linhas" className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Linha nova chega desligada: ligue depois da Curadoria de cor. Ligada, os produtos mapeados para ela mostram
            o Botão.
          </p>
          {linhas.length === 0 ? (
            <Vazio icone={Rows3} titulo="Nenhuma Linha ainda">
              A importação não encontrou bases. Importe de novo com os filtros.
            </Vazio>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="ps-0">Linha</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="hidden text-end sm:table-cell">Tons</TableHead>
                  <TableHead className="hidden text-end sm:table-cell">Com Cor de referência</TableHead>
                  <TableHead className="w-0">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="tabular-nums">
                {linhas.map((l) => {
                  const comCor = l.tons.filter((t) => t.com_cor).length;
                  return (
                    <TableRow key={l.id}>
                      <TableCell className="ps-0 whitespace-normal">
                        <span className="font-medium">
                          {l.marca} {l.nome}
                        </span>
                        {/* No celular, os números vêm embaixo do nome em vez de em colunas. */}
                        <span className="block text-xs text-muted-foreground sm:hidden">
                          {comCor} de {l.tons.length} Tons com Cor de referência
                        </span>
                      </TableCell>
                      <TableCell>
                        {l.ativa ? (
                          <Badge variant="outline" className="border-ok/25 bg-ok/10 text-ok">
                            Ligada
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Desligada</Badge>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-end sm:table-cell">{l.tons.length}</TableCell>
                      <TableCell className="hidden text-end sm:table-cell">
                        {comCor === l.tons.length ? comCor : <span className="text-marca">{comCor}</span>}
                      </TableCell>
                      <TableCell className="text-end">
                        <BotaoLinha loja={loja} linha={l} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TabsContent>
        <TabsContent value="produtos" className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Escolha a Linha de cada produto e o Tom de cada Variante. Sem Linha, o produto fica sem Botão.
          </p>
          <ul className="flex flex-col divide-y border-y">
            {produtos.map((p) => (
              <li key={`${p.id}-${p.linha ?? ""}`}>
                <FormProduto loja={loja} produto={p} linhas={linhas} />
              </li>
            ))}
          </ul>
        </TabsContent>
      </Abas>
    </PaginaDaLoja>
  );
}
