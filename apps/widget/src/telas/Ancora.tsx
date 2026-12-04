// Âncora (RF-202, RF-203): ela busca a base que já usa (marca ou Linha), escolhe a Linha e o Tom,
// com o swatch do Tom. "Não achei minha base" e "Não achei meu tom" levam ao Quiz.
//
// Cada resultado mostra uma fileira das cores da Linha (cor do produto, da Curadoria): ajuda a
// reconhecer a base sem foto. A foto da embalagem de outra marca só aparece quando a Loja liga
// "fotos das âncoras" na Aparência (G37).
import type { RespostaAncoras } from "@tone/contracts";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Api } from "../api.ts";
import {
  Bolinhas,
  Foto,
  IconeBusca,
  IconeCheck,
  IconeFechar,
  IconeSeguir,
  Moldura,
  nomeProprio,
  Swatch,
  Titulo,
  useContexto,
} from "../ui.tsx";

type LinhaDaBusca = RespostaAncoras["linhas"][number];
type Busca = { estado: "parada" | "buscando" | "erro" } | { estado: "pronta"; linhas: LinhaDaBusca[] };

const ESPERA_DIGITACAO_MS = 250;
const MINIMO = 2;

/** Atalhos antes de digitar: marcas da Biblioteca de âncoras. No celular, um toque vale a digitação. */
export const MARCAS_DE_ATALHO = ["Boca Rosa", "Bruna Tavares", "Maybelline", "Mari Maria", "Ruby Kisses", "MAC"];

function avisoDaBusca(b: Busca, q: string): string {
  if (q.trim().length < MINIMO) return "";
  if (b.estado === "buscando") return "Buscando…";
  if (b.estado === "erro") return "A busca não respondeu. Confira a conexão e digite de novo.";
  if (b.estado === "pronta") {
    const n = b.linhas.length;
    return n === 0
      ? `Nenhuma base encontrada para "${q.trim()}". Tente só o nome da marca.`
      : n === 1
        ? "1 base encontrada."
        : `${n} bases encontradas.`;
  }
  return "";
}

const tonsEmTexto = (n: number) => (n === 1 ? "1 tom" : `${n} tons`);

export function Ancora(props: {
  api: Api;
  aoEscolher: (tom: string) => void;
  aoQuiz: () => void;
  aoVoltar: () => void;
  aoFechar: () => void;
}) {
  const { fotosDasAncoras } = useContexto();
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState<Busca>({ estado: "parada" });
  const [linha, setLinha] = useState<LinhaDaBusca | null>(null);
  const [tom, setTom] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);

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

  // Na busca ela não achou a base; na lista de Tons, não achou o tom. Os dois levam ao Quiz.
  const naoAchei = (rotulo: string) => (
    <button class="botao discreto" type="button" onClick={props.aoQuiz}>
      {rotulo}
    </button>
  );

  if (linha) {
    const foto = fotosDasAncoras ? linha.imagem : null;
    return (
      <Moldura
        key="tons"
        altura="cheia"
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
            {naoAchei("Não achei meu tom")}
          </>
        }
      >
        <div class="cabeca-linha">
          <Foto url={foto} tamanho={48} classe="media" />
          <div>
            <Titulo>Qual é o seu tom na {linha.nome}?</Titulo>
            <p class="ajuda">
              {linha.marca} · {tonsEmTexto(linha.tons.length)}
            </p>
          </div>
        </div>
        <fieldset class="tons">
          <legend class="so-leitor">
            Tons da {linha.nome}, {linha.marca}
          </legend>
          {linha.tons.map((t) => {
            const nome = nomeProprio(t);
            return (
              <label key={t.id} class={t.id === tom ? "tom escolhido" : "tom"}>
                <input type="radio" name="tom" value={t.id} checked={t.id === tom} onChange={() => setTom(t.id)} />
                <span class="tom-cor">
                  <Swatch tom={t} tamanho="g" />
                  <IconeCheck />
                </span>
                <span class="tom-codigo">{t.codigo}</span>
                {nome ? <span class="tom-nome">{nome}</span> : null}
              </label>
            );
          })}
        </fieldset>
      </Moldura>
    );
  }

  const linhas = busca.estado === "pronta" ? busca.linhas : [];
  const curta = q.trim().length < MINIMO;
  return (
    // `key` diferente nas duas vistas: o título remonta e recebe o foco a cada troca.
    <Moldura
      key="busca"
      altura="cheia"
      aoVoltar={props.aoVoltar}
      aoFechar={props.aoFechar}
      acoes={naoAchei("Não achei minha base")}
    >
      <Titulo>Qual base você já usa?</Titulo>
      <label class="rotulo" for="tone-busca">
        Marca ou nome da base
      </label>
      <div class="campo-busca">
        <IconeBusca />
        <input
          ref={campo}
          id="tone-busca"
          class="campo"
          type="text"
          inputMode="search"
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterkeyhint="search"
          placeholder="Ex.: Fit Me, Boca Rosa"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          aria-describedby="tone-aviso-busca"
        />
        {q ? (
          <button
            class="limpar"
            type="button"
            aria-label="Limpar a busca"
            onClick={() => {
              setQ("");
              campo.current?.focus();
            }}
          >
            <IconeFechar />
          </button>
        ) : null}
      </div>
      <p id="tone-aviso-busca" class="aviso" role="status">
        {avisoDaBusca(busca, q)}
      </p>
      {curta ? (
        <div class="atalhos">
          <p class="ajuda" id="tone-atalhos">
            Ou comece por uma marca:
          </p>
          <ul class="chips" aria-labelledby="tone-atalhos">
            {MARCAS_DE_ATALHO.map((m) => (
              <li key={m}>
                <button class="chip" type="button" onClick={() => setQ(m)}>
                  {m}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {linhas.length > 0 ? (
        <ul class="lista" aria-label="Bases encontradas">
          {linhas.map((l) => (
            <li key={l.id}>
              <button class="item" type="button" onClick={() => setLinha(l)}>
                {fotosDasAncoras ? <Foto url={l.imagem} tamanho={48} classe="media" /> : null}
                <span class="item-texto">
                  <span class="item-marca">{l.marca}</span>
                  <span class="item-nome">{l.nome}</span>
                  <span class="item-cores">
                    <Bolinhas tons={l.tons} />
                    <span>{tonsEmTexto(l.tons.length)}</span>
                  </span>
                </span>
                <IconeSeguir />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </Moldura>
  );
}
