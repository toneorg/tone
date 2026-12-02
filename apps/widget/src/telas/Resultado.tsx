// Resultado (RF-303..306, RF-404): as três formas de `ResultadoDaRecomendacao` (um Tom com
// alternativas, dois Tons pelo Quiz, ou Sem tom), o carrinho pelo loader, Refazer e Apagar meus dados.
// Cada Tom aparece com o swatch da cor do produto; nada de escala nem de cor de pele.
import type { RespostaRecomendacao, TomRecomendado } from "@tone/contracts";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ResultadoCarrinho } from "../ponte.ts";
import { Moldura, nomeDoTom, Swatch, Titulo } from "../ui.tsx";

type Resultado = RespostaRecomendacao["resultado"];
type EstadoCarrinho = "enviando" | "ok" | "sem_estoque" | "falha";

const CONFIANCA = { alta: "Confiança alta", media: "Confiança média", baixa: "Confiança baixa" } as const;

const AVISO_CARRINHO: Record<EstadoCarrinho, string> = {
  enviando: "Adicionando…",
  ok: "Adicionado ao carrinho.",
  sem_estoque: "Esse tom está sem estoque agora.",
  falha: "Não deu para adicionar. Tente pela página do produto.",
};

function CartaoDoTom(props: {
  tom: TomRecomendado;
  rotulo?: string;
  motivo?: string;
  principal?: boolean;
  textoCarrinho: string;
  carrinho: EstadoCarrinho | undefined;
  aoAdicionar: (tom: TomRecomendado) => void;
}) {
  const { tom, carrinho } = props;
  const podeAdicionar = tom.em_estoque && tom.variante !== null;
  return (
    <li class={props.principal ? "cartao principal" : "cartao"}>
      <Swatch tom={tom} grande={props.principal} />
      <div class="cartao-texto">
        {props.rotulo ? <span class="cartao-rotulo">{props.rotulo}</span> : null}
        <strong class="cartao-tom">{nomeDoTom(tom)}</strong>
        {props.motivo ? <span class="cartao-motivo">{props.motivo}</span> : null}
        {!tom.em_estoque ? <span class="sem-estoque">Sem estoque agora</span> : null}
      </div>
      {podeAdicionar ? (
        <button
          class={props.principal ? "botao" : "botao contorno"}
          type="button"
          disabled={carrinho === "enviando" || carrinho === "ok"}
          onClick={() => props.aoAdicionar(tom)}
        >
          {carrinho === "ok" ? "No carrinho" : props.textoCarrinho}
          <span class="so-leitor">: tom {nomeDoTom(tom)}</span>
        </button>
      ) : null}
    </li>
  );
}

function Corpo(props: {
  resultado: Resultado;
  cartao: (tom: TomRecomendado, extra: { rotulo?: string; motivo?: string; principal?: boolean }) => preact.JSX.Element;
}) {
  const r = props.resultado;
  if (r.tipo === "sem_tom") {
    return (
      <>
        <Titulo>Esta base não tem um tom para você</Titulo>
        <p class="lead">{r.porque}</p>
        {r.outra_linha ? (
          <p class="lead">
            Nesta loja, a <strong>{r.outra_linha.nome}</strong> ({r.outra_linha.marca}) tem um tom para você.
          </p>
        ) : null}
      </>
    );
  }
  if (r.tipo === "tons") {
    return (
      <>
        <Titulo>Seus dois tons mais prováveis</Titulo>
        <p class="confianca baixa">{CONFIANCA.baixa}</p>
        <p class="lead">{r.porque}</p>
        <ul class="cartoes">
          {r.tons.map((t, i) =>
            props.cartao(t, { principal: true, rotulo: i === 0 ? "Mais provável" : "Também provável" }),
          )}
        </ul>
      </>
    );
  }
  return (
    <>
      <Titulo>Seu tom nesta base</Titulo>
      <ul class="cartoes">{props.cartao(r.tom, { principal: true })}</ul>
      <p class={`confianca ${r.confianca}`}>{CONFIANCA[r.confianca]}</p>
      <p class="lead">{r.porque}</p>
      {r.alternativas.length > 0 ? (
        <>
          <h2 class="subtitulo">Também pode servir</h2>
          <ul class="cartoes">{r.alternativas.map((a) => props.cartao(a.tom, { motivo: a.motivo }))}</ul>
        </>
      ) : null}
    </>
  );
}

export function Resultado(props: {
  resposta: RespostaRecomendacao;
  textoCarrinho: string;
  aoCarrinho: (tom: TomRecomendado) => Promise<ResultadoCarrinho>;
  aoRefazer: () => void;
  aoApagar: () => Promise<boolean>;
  aoFechar: () => void;
}) {
  const [carrinho, setCarrinho] = useState<Record<string, EstadoCarrinho>>({});
  const [aviso, setAviso] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [apagando, setApagando] = useState(false);
  const botaoApagar = useRef<HTMLButtonElement>(null);
  const botaoPedirApagar = useRef<HTMLButtonElement>(null);
  const primeiraVez = useRef(true);

  // A confirmação troca os botões de lugar: o foco vai para o botão de apagar e volta ao cancelar.
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    (confirmarApagar ? botaoApagar : botaoPedirApagar).current?.focus();
  }, [confirmarApagar]);

  const adicionar = async (tom: TomRecomendado) => {
    setCarrinho((c) => ({ ...c, [tom.id]: "enviando" }));
    setAviso(AVISO_CARRINHO.enviando);
    const r = await props.aoCarrinho(tom);
    const estado: EstadoCarrinho = r.ok ? "ok" : r.erro;
    setCarrinho((c) => ({ ...c, [tom.id]: estado }));
    setAviso(AVISO_CARRINHO[estado]);
  };

  const apagar = async () => {
    setApagando(true);
    const ok = await props.aoApagar();
    setApagando(false);
    if (!ok) setAviso("Não deu para apagar agora. Tente de novo em instantes.");
  };

  return (
    <Moldura
      aoFechar={props.aoFechar}
      acoes={
        confirmarApagar ? (
          <>
            <p class="confirmar" id="tone-confirmar">
              Apagar o que você respondeu e as indicações nesta loja?
            </p>
            <button
              ref={botaoApagar}
              class="botao perigo"
              type="button"
              disabled={apagando}
              onClick={apagar}
              aria-describedby="tone-confirmar"
            >
              {apagando ? "Apagando…" : "Apagar meus dados"}
            </button>
            <button class="botao discreto" type="button" onClick={() => setConfirmarApagar(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <div class="lado-a-lado">
            <button class="botao discreto" type="button" onClick={props.aoRefazer}>
              Refazer
            </button>
            <button
              ref={botaoPedirApagar}
              class="botao discreto"
              type="button"
              onClick={() => setConfirmarApagar(true)}
            >
              Apagar meus dados
            </button>
          </div>
        )
      }
    >
      <Corpo
        resultado={props.resposta.resultado}
        cartao={(tom, extra) => (
          <CartaoDoTom
            key={tom.id}
            tom={tom}
            {...extra}
            textoCarrinho={props.textoCarrinho}
            carrinho={carrinho[tom.id]}
            aoAdicionar={adicionar}
          />
        )}
      />
      <p class="aviso" role="status">
        {aviso}
      </p>
    </Moldura>
  );
}
