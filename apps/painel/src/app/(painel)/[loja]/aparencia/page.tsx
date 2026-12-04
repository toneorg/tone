import { DIAS_SINAL_POR_LINHA, type RespostaInstalacao, type RespostaUso } from "@tone/contracts";
import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Abas } from "@/componentes/abas.tsx";
import { Indicadores, Secao, StatusDaLoja } from "@/componentes/blocos.tsx";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { TabsContent } from "@/componentes/ui/tabs.tsx";
import { urlApi } from "@/lib/ambiente.ts";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { formatarInteiro, formatarMomento, plural } from "@/lib/formatar.ts";
import { type AbaDe, abaDaUrl } from "@/lib/navegacao.ts";
import { ROTULO_PLATAFORMA } from "@/lib/rotulos.ts";
import { cn } from "@/lib/utils.ts";
import { FormAparencia } from "./form-aparencia.tsx";
import { consumoDoMes, formatarMes } from "./formatar.ts";

export const metadata: Metadata = { title: "Aparência e instalação" };

const ABAS: { valor: AbaDe<"aparencia">; rotulo: string }[] = [
  { valor: "aparencia", rotulo: "Aparência" },
  { valor: "instalacao", rotulo: "Instalação" },
  { valor: "consumo", rotulo: "Consumo da Faixa" },
];

/** Aparência e instalação da Loja (RF-804): Aparência com prévia, status da instalação e consumo da Faixa. */
export default async function Aparencia({ params, searchParams }: PageProps<"/[loja]/aparencia">) {
  const { loja } = await params;
  const { aba } = await searchParams;
  const api = await apiDaSessao();
  const [{ aparencia }, instalacao, uso] = await lerOuSair(
    Promise.all([api.aparencia(loja), api.instalacao(loja), api.uso(loja)]),
  );
  const inicial = abaDaUrl("aparencia", aba);

  return (
    <PaginaDaLoja slug={loja} secao="aparencia">
      <Abas inicial={inicial} abas={ABAS} rotulo="Partes de Aparência e instalação">
        {/* Sempre montada: trocar de aba não perde o que foi editado e ainda não salvo. */}
        <TabsContent value="aparencia" forceMount className="data-[state=inactive]:hidden">
          <FormAparencia loja={loja} inicial={aparencia} urlApi={urlApi()} />
        </TabsContent>
        <TabsContent value="instalacao" className="flex flex-col gap-10">
          <Instalacao i={instalacao} />
        </TabsContent>
        <TabsContent value="consumo" className="flex flex-col gap-10">
          <Consumo uso={uso} />
        </TabsContent>
      </Abas>
    </PaginaDaLoja>
  );
}

/** Uma linha de "rótulo: valor" na lista de detalhes. */
function Detalhe({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function Instalacao({ i }: { i: RespostaInstalacao }) {
  const app = i.shopify;
  return (
    <>
      {app?.reautorizar && !app.desinstalado_em && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>A Shopify pediu uma nova autorização</AlertTitle>
          <AlertDescription>
            Abra o app tone no admin da Shopify para renovar. Enquanto isso, o Botão continua no ar.
          </AlertDescription>
        </Alert>
      )}
      <Secao titulo="Situação" descricao="Se a tone está carregando nas páginas de produto da sua loja.">
        <dl className="divide-y border-y">
          <Detalhe rotulo="Loja">
            <span className="flex flex-wrap items-center gap-2">
              <StatusDaLoja status={i.status} />
              {ROTULO_PLATAFORMA[i.plataforma]}
            </span>
          </Detalhe>
          {app && (
            <Detalhe rotulo="App Shopify">
              {app.desinstalado_em
                ? `Desinstalado em ${formatarMomento(app.desinstalado_em)}`
                : `Instalado em ${formatarMomento(app.instalado_em)}`}{" "}
              <span className="text-muted-foreground">({app.shop})</span>
            </Detalhe>
          )}
          <Detalhe rotulo="Último carregamento">
            {i.ultimo_carregamento ? (
              <span className="tabular-nums">{formatarMomento(i.ultimo_carregamento)}</span>
            ) : (
              <span className="text-muted-foreground">Ainda nenhum numa página de produto com Linha mapeada.</span>
            )}
          </Detalhe>
          <Detalhe rotulo="Páginas com Botão">
            <span className="tabular-nums">{plural(i.produtos.com_botao, "produto", "produtos")}</span>
            {i.produtos.sem_linha > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · {formatarInteiro(i.produtos.sem_linha)} ainda sem Linha (sem Botão)
              </span>
            )}
          </Detalhe>
        </dl>
      </Secao>
      {!app && (
        <Secao
          titulo="Script"
          descricao="Fora da Shopify, a tone cola este script no tema da loja, em todas as páginas."
        >
          <pre className="rounded-md border bg-muted px-4 py-3 font-mono text-xs break-all whitespace-pre-wrap select-all">
            <code>{`<script async src="${i.url_loader}"></script>`}</code>
          </pre>
        </Secao>
      )}
      {i.linhas.length > 0 && (
        <Secao
          titulo="Linhas no ar"
          descricao={`Linhas com produto mapeado e o último carregamento numa página delas, nos últimos ${DIAS_SINAL_POR_LINHA} dias.`}
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="ps-0">Linha</TableHead>
                <TableHead className="text-end">Produtos</TableHead>
                <TableHead className="text-end">Último carregamento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {i.linhas.map((l) => (
                <TableRow key={l.id}>
                  <TableHead scope="row" className="ps-0 font-normal text-foreground">
                    {l.nome}
                  </TableHead>
                  <TableCell className="text-end">{formatarInteiro(l.produtos)}</TableCell>
                  <TableCell className={cn("text-end", !l.ultimo_sinal && "text-muted-foreground")}>
                    {formatarMomento(l.ultimo_sinal, "Nenhum")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Secao>
      )}
    </>
  );
}

function Consumo({ uso }: { uso: RespostaUso }) {
  const { fracao, frase } = consumoDoMes(uso);
  const passou = fracao !== null && fracao > 1;
  const [, ...anteriores] = uso.meses;
  return (
    <>
      <Secao
        titulo="Este mês"
        descricao="Cada Recomendação entregue no Widget conta uma vez por Linha, por Visitante, por dia."
      >
        <Indicadores
          colunas={2}
          itens={[
            {
              rotulo: "Recomendações cobradas",
              valor: formatarInteiro(uso.meses[0]?.recomendacoes_cobradas ?? 0),
            },
            { rotulo: "Teto da Faixa", valor: uso.teto === null ? "Sem teto" : formatarInteiro(uso.teto) },
          ]}
        />
        {fracao !== null && (
          // A frase logo abaixo diz o mesmo em texto; a barra é só visual.
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", passou ? "bg-destructive" : "bg-primary")}
              style={{ width: `${Math.min(100, fracao * 100)}%` }}
            />
          </div>
        )}
        <p className={cn("text-sm", passou && "text-destructive")}>{frase}</p>
      </Secao>
      {anteriores.length > 0 && (
        <Secao titulo="Meses anteriores">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="ps-0">Mês</TableHead>
                <TableHead className="text-end">Recomendações cobradas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {anteriores.map((m) => (
                <TableRow key={m.mes}>
                  <TableCell className="ps-0 first-letter:uppercase">{formatarMes(m.mes)}</TableCell>
                  <TableCell className="text-end">{formatarInteiro(m.recomendacoes_cobradas)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Secao>
      )}
    </>
  );
}
