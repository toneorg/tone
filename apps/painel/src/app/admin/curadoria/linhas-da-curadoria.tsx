import type { ResumoDaLinhaNaCuradoria } from "@tone/contracts";
import Link from "next/link";

const inteiro = new Intl.NumberFormat("pt-BR");

/** Lista de Linhas da Curadoria de cor (Biblioteca ou Loja), cada uma levando à tela da Linha. */
export function LinhasDaCuradoria({ linhas, vazio }: { linhas: ResumoDaLinhaNaCuradoria[]; vazio: string }) {
  if (linhas.length === 0) return <p className="text-small text-graphite">{vazio}</p>;
  return (
    <ul className="divide-y divide-rule rounded-panel bg-surface shadow-raised">
      {linhas.map((l) => (
        <li key={l.id}>
          <Link
            href={`/admin/curadoria/linhas/${l.id}`}
            className="flex min-h-11 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-sunken"
          >
            <span className="text-ui">
              {l.marca} {l.nome}
              {!l.ativa && <span className="ml-2 text-caption text-graphite">desligada</span>}
            </span>
            <span className="text-caption text-graphite tabular-nums">
              {inteiro.format(l.tons)} {l.tons === 1 ? "Tom" : "Tons"}
              {l.sem_cor > 0 && ` · ${inteiro.format(l.sem_cor)} sem cor`}
              {l.com_alerta > 0 ? (
                <span className="text-alert"> · {inteiro.format(l.com_alerta)} para revisar</span>
              ) : (
                " · nada para revisar"
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
