// Âncora (RF-202, RF-203): ela busca a base que já usa (marca ou Linha), escolhe a Linha e o Tom,
// com o swatch do Tom. "Não achei a minha" e "Não uso base" levam ao Quiz.
import type { RespostaAncoras } from "@tone/contracts";
import { useEffect, useState } from "preact/hooks";
import type { Api } from "../api.ts";
import { Moldura, nomeDoTom, Swatch, Titulo } from "../ui.tsx";

type LinhaDaBusca = RespostaAncoras["linhas"][number];
type Busca = { estado: "parada" | "buscando" | "erro" } | { estado: "pronta"; linhas: LinhaDaBusca[] };

const ESPERA_DIGITACAO_MS = 250;
const MINIMO = 2;

function avisoDaBusca(b: Busca, q: string): string {
  if (q.trim().length < MINIMO) return "";
  if (b.estado === "buscando") return "Buscando…";
  if (b.estado === "erro") return "A busca não respondeu. Confira a conexão e digite de novo.";
  if (b.estado === "pronta") {
    const n = b.linhas.length;
    return n === 0 ? "Nenhuma base com esse nome." : n === 1 ? "1 base encontrada." : `${n} bases encontradas.`;
  }
  return "";
}

export function Ancora(props: {
  api: Api;
  aoEscolher: (tom: string) => void;
  aoQuiz: () => void;
  aoVoltar: () => void;
  aoFechar: () => void;
}) {
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState<Busca>({ estado: "parada" });
  const [linha, setLinha] = useState<LinhaDaBusca | null>(null);
  const [tom, setTom] = useState<string | null>(null);

  useEffect(() => {
    const termo = q.trim();
    if (termo.length < MINIMO) {
      setBusca({ estado: "parada" });
      return;
    }
    const controle = new AbortController();
    const relogio = setTimeout(() => {
      setBusca({ estado: "buscando" });
      props.api
        .ancoras(termo, controle.signal)
        .then((r) => controle.signal.aborted || setBusca({ estado: "pronta", linhas: r.linhas }))
        .catch(() => controle.signal.aborted || setBusca({ estado: "erro" }));
    }, ESPERA_DIGITACAO_MS);
    return () => {
      clearTimeout(relogio);
      controle.abort();
    };
  }, [q, props.api]);

  const naoAchei = (
    <button class="botao discreto" type="button" onClick={props.aoQuiz}>
      Não achei a minha
    </button>
  );

  if (linha) {
    return (
      <Moldura
        key="tons"
        aoVoltar={() => {
          setLinha(null);
          setTom(null);
        }}
        aoFechar={props.aoFechar}
        acoes={
          <>
            <button class="botao" type="button" disabled={!tom} onClick={() => tom && props.aoEscolher(tom)}>
              Ver meu tom
            </button>
            {naoAchei}
          </>
        }
      >
        <Titulo>Qual é o seu tom na {linha.nome}?</Titulo>
        <fieldset class="tons">
          <legend class="so-leitor">
            Tons da {linha.nome}, {linha.marca}
          </legend>
          {linha.tons.map((t) => (
            <label key={t.id} class={t.id === tom ? "tom escolhido" : "tom"}>
              <input type="radio" name="tom" value={t.id} checked={t.id === tom} onChange={() => setTom(t.id)} />
              <Swatch tom={t} />
              <span>{nomeDoTom(t)}</span>
            </label>
          ))}
        </fieldset>
      </Moldura>
    );
  }

  const linhas = busca.estado === "pronta" ? busca.linhas : [];
  return (
    // `key` diferente nas duas vistas: o título remonta e recebe o foco a cada troca.
    <Moldura key="busca" aoVoltar={props.aoVoltar} aoFechar={props.aoFechar} acoes={naoAchei}>
      <Titulo>Qual base você já usa e gosta?</Titulo>
      <label class="rotulo" for="tone-busca">
        Marca ou nome da base
      </label>
      <input
        id="tone-busca"
        class="campo"
        type="search"
        autocomplete="off"
        enterkeyhint="search"
        placeholder="Ex.: Fit Me, Boca Rosa"
        value={q}
        onInput={(e) => setQ((e.target as HTMLInputElement).value)}
        aria-describedby="tone-aviso-busca"
      />
      <p id="tone-aviso-busca" class="aviso" role="status">
        {avisoDaBusca(busca, q)}
      </p>
      {linhas.length > 0 ? (
        <ul class="lista" aria-label="Bases encontradas">
          {linhas.map((l) => (
            <li key={l.id}>
              <button class="item" type="button" onClick={() => setLinha(l)}>
                <span class="item-marca">{l.marca}</span>
                <span class="item-nome">{l.nome}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Moldura>
  );
}
