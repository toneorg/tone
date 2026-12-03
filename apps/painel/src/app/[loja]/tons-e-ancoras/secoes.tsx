// Telas de "Tons e âncoras" (RF-803) a partir das respostas da API, sem buscar nada: a página busca,
// e os testes renderizam com dados de fixture. A única cor da tela é a do swatch do Tom (Cor de
// referência do produto); nada fala de pele.
import {
  type ClientesNaCelula,
  DIAS_TONS_E_ANCORAS,
  type LinhaNosTons,
  MINIMO_POR_CELULA,
  type RespostaAncorasDoPainel,
  type RespostaTonsDoPainel,
  type TomDoPainel,
} from "@tone/contracts";
import type { ReactNode } from "react";
import { larguraDaBarra, maiorDe, nomeDoTom, textoClientes, textoFracao, textoPeriodo } from "./formato.ts";

const CARTAO = "flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised";

function Secao({ titulo, descricao, children }: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" aria-label={titulo}>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl">{titulo}</h2>
        <p className="text-small text-graphite">{descricao}</p>
      </div>
      {children}
    </section>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-panel bg-sunken px-5 py-4 text-small text-graphite">{children}</p>;
}

/** Bolinha com a cor do swatch do Tom; sem cor curada, só o contorno. */
function Swatch({ hex }: { hex: TomDoPainel["hex"] }) {
  return (
    <span
      aria-hidden
      className="size-5 shrink-0 rounded-full border border-edge"
      style={hex ? { backgroundColor: hex } : undefined}
    />
  );
}

function Numero({ clientes }: { clientes: ClientesNaCelula }) {
  return (
    <span className={`shrink-0 text-small tabular-nums ${clientes === null ? "text-graphite italic" : ""}`}>
      {textoClientes(clientes)}
    </span>
  );
}

/** Uma linha de ranking: rótulo, número e a barra frente ao maior da lista. */
function Item({ rotulo, clientes, maior }: { rotulo: ReactNode; clientes: ClientesNaCelula; maior: number }) {
  const largura = larguraDaBarra(clientes, maior);
  return (
    <li className="flex flex-col gap-1.5 py-2">
      <div className="flex items-center justify-between gap-4">
        <span className="flex min-w-0 items-center gap-2 text-ui">{rotulo}</span>
        <Numero clientes={clientes} />
      </div>
      {largura > 0 && (
        <span aria-hidden className="h-1.5 rounded-full bg-sunken">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${largura}%` }} />
        </span>
      )}
    </li>
  );
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-panel bg-surface px-5 py-4 shadow-raised">
      <span className="text-caption text-graphite">{rotulo}</span>
      <span className="font-display text-3xl tabular-nums">{valor}</span>
    </div>
  );
}

function CartaoLinha({ linha }: { linha: LinhaNosTons }) {
  const maior = maiorDe(linha.tons);
  return (
    <article className={CARTAO}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-lg font-medium">{linha.nome}</h3>
        <span className="text-caption text-graphite">
          {textoClientes(linha.clientes)} · Sem tom: {textoFracao(linha.fracao_sem_tom)}
        </span>
      </div>
      {linha.tons.length === 0 ? (
        <p className="text-small text-graphite">Só Sem tom nesta Linha no período.</p>
      ) : (
        <ol className="divide-y divide-rule">
          {linha.tons.map((t) => (
            <Item
              key={t.id}
              maior={maior}
              clientes={t.clientes}
              rotulo={
                <>
                  <Swatch hex={t.hex} />
                  <span className="truncate">{nomeDoTom(t)}</span>
                </>
              }
            />
          ))}
        </ol>
      )}
    </article>
  );
}

function Rupturas({ rupturas }: { rupturas: RespostaTonsDoPainel["rupturas"] }) {
  if (rupturas.length === 0) return <Vazio>Nenhum Tom recomendado ficou sem estoque no período.</Vazio>;
  return (
    <div className="overflow-x-auto rounded-panel bg-surface shadow-raised">
      <table className="w-full text-left text-small">
        <thead className="text-caption text-graphite">
          <tr className="border-b border-rule">
            <th scope="col" className="px-5 py-3 font-normal">
              Tom
            </th>
            <th scope="col" className="px-5 py-3 font-normal">
              Linha
            </th>
            <th scope="col" className="px-5 py-3 font-normal">
              Recomendado sem estoque para
            </th>
            <th scope="col" className="px-5 py-3 font-normal">
              Estoque agora
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rupturas.map((r) => (
            <tr key={r.id}>
              <td className="px-5 py-3">
                <span className="flex items-center gap-2 text-ui">
                  <Swatch hex={r.hex} />
                  {nomeDoTom(r)}
                </span>
              </td>
              <td className="px-5 py-3">{r.linha}</td>
              <td className="px-5 py-3">
                <Numero clientes={r.clientes} />
              </td>
              <td className={`px-5 py-3 ${r.em_estoque_agora ? "" : "text-alert"}`}>
                {r.em_estoque_agora ? "Voltou ao estoque" : "Ainda sem estoque"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Citadas({
  titulo,
  itens,
}: {
  titulo: string;
  itens: { chave: string; rotulo: string; clientes: ClientesNaCelula }[];
}) {
  const maior = maiorDe(itens);
  return (
    <article className={CARTAO}>
      <h3 className="text-lg font-medium">{titulo}</h3>
      <ol className="divide-y divide-rule">
        {itens.map((i) => (
          <Item
            key={i.chave}
            maior={maior}
            clientes={i.clientes}
            rotulo={<span className="truncate">{i.rotulo}</span>}
          />
        ))}
      </ol>
    </article>
  );
}

function Ancoras({ ancoras }: { ancoras: RespostaAncorasDoPainel }) {
  // Toda Linha citada tem marca: sem marca citada, não há Linha.
  if (ancoras.marcas.length === 0) {
    return <Vazio>Nenhuma Cliente citou uma base que já usa no período. As que fizeram o Quiz não entram aqui.</Vazio>;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Citadas
        titulo="Marcas"
        itens={ancoras.marcas.map((m) => ({ chave: m.nome, rotulo: m.nome, clientes: m.clientes }))}
      />
      <Citadas
        titulo="Linhas"
        itens={ancoras.linhas.map((l) => ({
          chave: `${l.marca}/${l.nome}`,
          rotulo: `${l.marca} ${l.nome}`,
          clientes: l.clientes,
        }))}
      />
    </div>
  );
}

/** A seção inteira: resumo, Tons por Linha, rupturas e Âncoras. */
export function TonsEAncoras({ tons, ancoras }: { tons: RespostaTonsDoPainel; ancoras: RespostaAncorasDoPainel }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Tons e âncoras</h1>
        <p className="text-small text-graphite">
          Últimos {DIAS_TONS_E_ANCORAS} dias, de {textoPeriodo(tons.periodo)}. Cada Cliente conta uma vez; grupos com
          menos de {MINIMO_POR_CELULA} Clientes aparecem como amostra pequena.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Resumo rotulo="Clientes com Recomendação" valor={textoClientes(tons.clientes)} />
        <Resumo rotulo="Receberam Sem tom" valor={textoFracao(tons.fracao_sem_tom)} />
        <Resumo rotulo="Citaram uma base que já usam" valor={textoClientes(ancoras.clientes)} />
      </div>

      <Secao titulo="Tons mais recomendados" descricao="Por Linha, o Tom que a tone indicou como principal.">
        {tons.linhas.length === 0 ? (
          <Vazio>Ainda não há Recomendações no período. Os Tons aparecem aqui quando as Clientes usarem a tone.</Vazio>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {tons.linhas.map((l) => (
              <CartaoLinha key={l.id} linha={l} />
            ))}
          </div>
        )}
      </Secao>

      <Secao
        titulo="Rupturas"
        descricao="Tons que a tone recomendou enquanto estavam sem estoque. A tone mostra o Tom com o aviso, sem trocar por outro."
      >
        <Rupturas rupturas={tons.rupturas} />
      </Secao>

      <Secao titulo="Âncoras" descricao="As bases que as Clientes disseram já usar e gostar, por marca e por Linha.">
        <Ancoras ancoras={ancoras} />
      </Secao>
    </>
  );
}
