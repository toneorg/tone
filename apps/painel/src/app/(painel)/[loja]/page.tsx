import type { RespostaResultados } from "@tone/contracts";
import { CircleCheck } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { AvisoDeAmostra, Indicadores, Passos, Secao } from "@/componentes/blocos.tsx";
import { PaginaDaLoja } from "@/componentes/casca/pagina.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { apiDaSessao, lerLoja, lerOuSair } from "@/lib/api.ts";
import { caminhoDaSecao } from "@/lib/navegacao.ts";
import { passosDaLojista, passosDoAdmin } from "@/lib/onboarding.ts";
import { formatarData, funilTemEscondido, indicadoresDoFunil } from "./resultados/formatar.ts";

export const metadata: Metadata = { title: "Visão geral" };

/**
 * A entrada da Loja: se a tone está no ar, o próximo passo do Onboarding e o resumo dos últimos 30
 * dias, em vez de cair direto numa tabela vazia.
 */
export default async function VisaoGeral({ params }: PageProps<"/[loja]">) {
  const { loja: slug } = await params;
  const api = await apiDaSessao();
  const [{ admin }, instalacao, resultados] = await Promise.all([
    lerLoja(slug),
    lerOuSair(api.instalacao(slug)),
    lerOuSair(api.resultados(slug)),
  ]);
  const passos = admin
    ? passosDoAdmin(slug, await lerOuSair(api.admin.config(slug)), instalacao)
    : passosDaLojista(slug, instalacao);
  const tudoFeito = passos.every((p) => p.feito);

  return (
    <PaginaDaLoja slug={slug} secao="">
      {tudoFeito ? (
        <Alert>
          <CircleCheck aria-hidden="true" className="text-ok" />
          <AlertTitle>A tone está no ar nesta Loja</AlertTitle>
          <AlertDescription>
            O Botão aparece nas páginas de produto com Linha ligada. Acompanhe o efeito em Resultados.
          </AlertDescription>
        </Alert>
      ) : (
        <Secao
          titulo={admin ? "Onboarding" : "Instalação da tone"}
          descricao={
            admin
              ? "O caminho até o Botão estar no ar. Faça os passos na ordem: cada um abre a seção onde ele acontece."
              : "O que falta para o Botão aparecer na sua loja. O time tone cuida do catálogo e da publicação."
          }
        >
          <Passos passos={passos} rotulo={admin ? "Andamento do Onboarding" : "Andamento da instalação"} />
        </Secao>
      )}
      <Resumo slug={slug} r={resultados} />
    </PaginaDaLoja>
  );
}

function Resumo({ slug, r }: { slug: string; r: RespostaResultados }) {
  return (
    <Secao
      titulo="Últimos 30 dias"
      descricao={`De ${formatarData(r.periodo.de)} a ${formatarData(r.periodo.ate)}, entre quem pode ver a tone.`}
      acoes={
        <Button asChild variant="outline" size="sm">
          <Link href={caminhoDaSecao(slug, "resultados") as Route}>Ver Resultados</Link>
        </Button>
      }
    >
      <Indicadores
        colunas={4}
        itens={indicadoresDoFunil(r.funil, r.moeda, ["expostos", "recomendacoes", "pedidos_atribuidos", "receita"])}
      />
      {funilTemEscondido(r.funil) && <AvisoDeAmostra compacto />}
    </Secao>
  );
}
