import type { LojaDoAdmin, LojaDoPainel, StatusLoja } from "@tone/contracts";
import { Store } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormNovaLoja } from "@/componentes/admin/form-nova-loja.tsx";
import { StatusDaLoja, Vazio } from "@/componentes/blocos.tsx";
import { Pagina } from "@/componentes/casca/pagina.tsx";
import { Badge } from "@/componentes/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/componentes/ui/table.tsx";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { caminhoDaLoja } from "@/lib/navegacao.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";

export const metadata: Metadata = { title: "Lojas" };

/** Entrada do painel: com uma Loja, abre ela; com várias, escolhe. O Admin tone vê todas e cria Lojas (#31). */
export default async function Inicio() {
  const api = await apiDaSessao();
  const { admin, lojas } = await lerOuSair(api.lojas());
  const [unica] = lojas;
  if (!admin && lojas.length === 1 && unica) redirect(caminhoDaLoja(unica.slug) as Route);
  if (admin) return <Admin {...(await lerOuSair(api.admin.lojas()))} />;

  return (
    <Pagina
      trilha={[{ nome: "Suas Lojas" }]}
      titulo="Suas Lojas"
      descricao="As Lojas em que você está na equipe. Escolha uma para ver resultados, aparência e instalação."
    >
      {lojas.length === 0 ? (
        <Vazio icone={Store} titulo="Sua conta ainda não está em nenhuma Loja">
          Peça a quem já usa o painel da sua marca para convidar você (em Equipe), ou fale com o time tone.
        </Vazio>
      ) : (
        <TabelaDeLojas lojas={lojas} />
      )}
    </Pagina>
  );
}

function NomeDaLoja({ loja }: { loja: Pick<LojaDoPainel, "slug" | "nome"> }) {
  return (
    <Link href={caminhoDaLoja(loja.slug) as Route} className="group flex flex-col font-medium">
      <span className="underline decoration-foreground/25 underline-offset-4 group-hover:decoration-current">
        {loja.nome}
      </span>
      <span className="font-mono text-xs font-normal text-muted-foreground">{loja.slug}</span>
    </Link>
  );
}

function TabelaDeLojas({ lojas }: { lojas: LojaDoPainel[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="ps-0">Loja</TableHead>
          <TableHead className="text-end">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lojas.map((l) => (
          <TableRow key={l.slug}>
            <TableCell className="ps-0">
              <NomeDaLoja loja={l} />
            </TableCell>
            <TableCell className="text-end">
              <StatusDaLoja status={l.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const ORDEM_DO_RESUMO: StatusLoja[] = ["ativa", "onboarding", "pausada", "encerrada"];

/** Todas as Lojas para o Admin tone (RF-901). O resumo deixa a Loja de demonstração de fora. */
function Admin({ lojas, resumo }: { lojas: LojaDoAdmin[]; resumo: Record<StatusLoja, number> }) {
  const contagem =
    ORDEM_DO_RESUMO.filter((s) => resumo[s] > 0)
      .map((s) => `${resumo[s]} ${ROTULO_STATUS[s].toLowerCase()}`)
      .join(" · ") || "Nenhuma Loja ainda";
  return (
    <Pagina
      trilha={[{ nome: "Admin tone" }, { nome: "Lojas" }]}
      titulo="Lojas"
      descricao={`Todas as Lojas da tone: ${contagem} (sem contar a demonstração). Abra uma para fazer o Onboarding.`}
      acoes={<FormNovaLoja />}
    >
      {lojas.length === 0 ? (
        <Vazio icone={Store} titulo="Nenhuma Loja ainda" acao={<FormNovaLoja />}>
          Crie a primeira Loja. Ela nasce em Onboarding e abre no Catálogo para importar as bases.
        </Vazio>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="ps-0">Loja</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-end">Produtos com Botão</TableHead>
              <TableHead className="hidden text-end md:table-cell">Grupo de controle</TableHead>
              <TableHead className="hidden md:table-cell">Faixa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {lojas.map((l) => (
              <TableRow key={l.slug}>
                <TableCell className="ps-0">
                  <span className="flex items-start gap-2">
                    <NomeDaLoja loja={l} />
                    {l.demo && <Badge variant="outline">Demonstração</Badge>}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusDaLoja status={l.status} />
                </TableCell>
                <TableCell className="text-end">
                  {l.produtos_no_ar === 0 ? <span className="text-muted-foreground">Nenhum</span> : l.produtos_no_ar}
                </TableCell>
                <TableCell className="hidden text-end md:table-cell">{l.controle_pct}%</TableCell>
                <TableCell className="hidden md:table-cell">{l.faixa}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Pagina>
  );
}
