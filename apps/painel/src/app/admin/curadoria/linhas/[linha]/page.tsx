import type { TomDaCuradoria } from "@tone/contracts";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { formatarFracao, formatarL, ROTULO_ALERTA, ROTULO_ORIGEM, ROTULO_SUBTOM } from "../../formulario.ts";
import { EditorDoTom } from "./editor-do-tom.tsx";
import { LigarLinha } from "./ligar-linha.tsx";

export const metadata: Metadata = { title: "Linha na Curadoria de cor" };

/**
 * A tela por Linha da Curadoria de cor (RF-903, RF-904): cada Tom com swatch, Cor de referência,
 * Profundidade, Subtom, confiança, origem e os alertas, e o editor que tira a cor do swatch.
 */
export default async function LinhaDaCuradoria({ params }: PageProps<"/admin/curadoria/linhas/[linha]">) {
  const { linha: id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { linha, tons } = await lerOuSair((await apiDaSessao()).curadoria.linha(id));
  const comAlerta = tons.filter((t) => t.alertas.length > 0).length;
  const voltar = linha.loja ? `/admin/curadoria/lojas/${linha.loja.slug}` : "/admin/curadoria";

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          href={voltar as Route}
          className="min-h-11 content-center self-start text-small text-accent-text underline underline-offset-4"
        >
          {linha.loja ? `Voltar às Linhas de ${linha.loja.nome}` : "Voltar à Curadoria de cor"}
        </Link>
        <h1 className="font-display text-4xl">
          {linha.marca} {linha.nome}
        </h1>
        <p className="text-small text-graphite">
          {linha.loja ? `Linha da Loja ${linha.loja.nome}` : "Linha da Biblioteca de âncoras"} ·{" "}
          {linha.ativa ? "ligada" : "desligada"} · {tons.length} {tons.length === 1 ? "Tom" : "Tons"}
          {comAlerta > 0 && <span className="text-alert"> · {comAlerta} para revisar</span>}
        </p>
      </div>
      {!linha.loja && <LigarLinha linha={linha.id} ativa={linha.ativa} />}
      {tons.length === 0 ? (
        <p className="text-small text-graphite">Esta Linha ainda não tem Tons.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tons.map((t) => (
            <li key={t.id}>
              <CartaoDoTom linha={linha.id} tom={t} biblioteca={!linha.loja} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CartaoDoTom({ linha, tom, biblioteca }: { linha: string; tom: TomDaCuradoria; biblioteca: boolean }) {
  const titulo = tom.nome && tom.nome !== tom.codigo ? `${tom.codigo} · ${tom.nome}` : tom.codigo;
  return (
    <details className="group rounded-panel bg-surface shadow-raised">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-5">
        <span
          aria-hidden="true"
          className="size-10 shrink-0 rounded-tag border border-edge"
          style={tom.cor ? { background: tom.cor.hex } : undefined}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-ui">{titulo}</span>
          <span className="text-caption text-graphite tabular-nums">
            {tom.cor
              ? `${tom.cor.hex} · L* ${formatarL(tom.cor.lab.l)} · ${ROTULO_ORIGEM[tom.cor.origem]} · confiança ${formatarFracao(tom.cor.confianca)}`
              : "Sem Cor de referência"}
          </span>
          <span className="text-caption text-graphite tabular-nums">
            Profundidade {formatarFracao(tom.profundidade)} · Subtom {tom.subtom ? ROTULO_SUBTOM[tom.subtom] : "—"}
            {!biblioteca && ` · ${tom.variantes} ${tom.variantes === 1 ? "Variante" : "Variantes"}`}
          </span>
        </span>
        {tom.alertas.length > 0 && (
          <ul className="flex basis-full flex-col gap-1 text-caption text-alert sm:basis-auto">
            {tom.alertas.map((a) => (
              <li key={a}>{ROTULO_ALERTA[a]}</li>
            ))}
          </ul>
        )}
        <span className="text-small text-accent-text group-open:hidden">Editar</span>
      </summary>
      <div className="border-t border-rule p-4 sm:p-5">
        <EditorDoTom linha={linha} tom={tom} />
      </div>
    </details>
  );
}
