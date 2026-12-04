// Resultado (RF-303..306, RF-404): as três formas de `ResultadoDaRecomendacao` (um Tom com
// alternativas, dois Tons pelo Quiz, ou Sem tom), o carrinho pelo loader, Refazer e Apagar meus dados.
// O Tom aparece sobre a foto do produto da Loja (a da página) com o swatch da cor do produto; sem
// foto, só o swatch. Nada de escala nem de cor de pele.
import type { RespostaRecomendacao, TomRecomendado } from "@tone/contracts";
import type { DestinoDoWidget } from "@tone/contracts/mensagens";
import { useEffect, useRef, useState } from "preact/hooks";
import type { ResultadoCarrinho } from "../ponte.ts";
import {
  Foto,
  IconeCheck,
  IconeSeguir,
  Moldura,
  nomeDoTom,
  nomeProprio,
  Swatch,
  Titulo,
  urlNoTamanho,
  useContexto,
} from "../ui.tsx";

type Resultado = RespostaRecomendacao["resultado"];
type EstadoCarrinho = "enviando" | "ok" | "sem_estoque" | "falha";

const CONFIANCA = { alta: "Confiança alta", media: "Confiança média", baixa: "Confiança baixa" } as const;

/** A pílula da Confiança: o texto diz o nível, e três barras mostram quanto (sem cor, nada de escala). */
function Confianca(props: { nivel: keyof typeof CONFIANCA }) {
  return (
    <p class={`confianca ${props.nivel}`}>
      <span class="nivel" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {CONFIANCA[props.nivel]}
    </p>
  );
}

/** O aviso de cada estado do carrinho, sempre com o Tom pelo nome: "esse tom" não diz qual. */
function avisoDoCarrinho(estado: Exclude<EstadoCarrinho, "ok">, tom: TomRecomendado): string {
  const nome = nomeDoTom(tom);
  if (estado === "enviando") return `Adicionando o ${nome} ao carrinho…`;
  if (estado === "sem_estoque") return `O ${nome} acabou nesta loja. Escolha um dos outros tons.`;
  return `Não deu para adicionar o ${nome}. Tente de novo ou escolha o tom na página do produto.`;
}

/**
 * O Tom indicado acabou na Loja: ele continua sendo o mais indicado, e a frase só promete os tons
 * abaixo quando eles existem e estão em estoque.
 */
function avisoSemEstoque(tom: TomRecomendado, alternativas: { tom: TomRecomendado }[]): string {
  const base = `O ${nomeDoTom(tom)} acabou nesta loja, mas continua sendo o mais indicado para você.`;
  const comEstoque = alternativas.filter((a) => a.tom.em_estoque).length;
  if (comEstoque === 0) return base;
  if (comEstoque === alternativas.length) return `${base} Os tons abaixo são os mais próximos e estão em estoque.`;
  return `${base} Os tons abaixo são os mais próximos; os que têm o botão Adicionar estão em estoque.`;
}

const podeAdicionar = (t: TomRecomendado) => t.em_estoque && t.variante !== null;

/** A foto do produto da Loja com a bolinha do Tom no canto; sem foto (ou se ela não carrega), o swatch grande. */
function VisualDoTom(props: { tom: TomRecomendado; foto: string | null | undefined }) {
  const [falhou, setFalhou] = useState(false);
  if (!props.foto || falhou) {
    return (
      <span class="visual so-cor">
        <Swatch tom={props.tom} tamanho="xg" />
      </span>
    );
  }
  return (
    <span class="visual">
      <img
        class="foto"
        src={urlNoTamanho(props.foto, 192)}
        width={96}
        height={96}
        alt=""
        decoding="async"
        referrerpolicy="no-referrer"
        onError={() => setFalhou(true)}
      />
      <Swatch tom={props.tom} tamanho="m" />
    </span>
  );
}

function BotaoCarrinho(props: {
  tom: TomRecomendado;
  texto: string;
  estado: EstadoCarrinho | undefined;
  contorno?: boolean;
  aoAdicionar: (tom: TomRecomendado) => void;
}) {
  const enviando = props.estado === "enviando";
  return (
    <button
      class={props.contorno ? "botao contorno" : "botao"}
      type="button"
      disabled={enviando}
      aria-busy={enviando}
      onClick={() => props.aoAdicionar(props.tom)}
    >
      {enviando ? "Adicionando…" : props.texto}
      <span class="so-leitor">: tom {nomeDoTom(props.tom)}</span>
    </button>
  );
}

function Corpo(props: {
  resultado: Resultado;
  textoCarrinho: string;
  carrinho: Record<string, EstadoCarrinho>;
  aoAdicionar: (tom: TomRecomendado) => void;
}) {
  const { produto } = useContexto();
  const r = props.resultado;
  const nesta = produto ? `na ${produto.nome}` : "nesta base";

  if (r.tipo === "sem_tom") {
    const outra = r.outra_linha;
    return (
      <>
        <Titulo>Esta base não tem um tom para você</Titulo>
        <p class="lead">{r.porque}</p>
        {outra ? (
          <div class="sugestao">
            <Foto url={outra.imagem} tamanho={64} classe="media" />
            <p>
              Nesta loja, a <strong>{outra.nome}</strong> ({outra.marca}) tem um tom para você.
            </p>
          </div>
        ) : null}
      </>
    );
  }

  if (r.tipo === "tons") {
    return (
      <>
        <Titulo>Seus dois tons mais prováveis {nesta}</Titulo>
        <Confianca nivel="baixa" />
        <p class="lead">{r.porque}</p>
        <ul class="dupla">
          {r.tons.map((t, i) => {
            const nome = nomeProprio(t);
            return (
              <li key={t.id} class="cartao-tom">
                <Swatch tom={t} tamanho="xg" />
                <span class="cartao-rotulo">{i === 0 ? "Mais provável" : "Também provável"}</span>
                <strong class="cartao-codigo">{t.codigo}</strong>
                {nome ? <span class="cartao-nome">{nome}</span> : null}
                {podeAdicionar(t) ? (
                  <BotaoCarrinho
                    tom={t}
                    texto="Adicionar"
                    contorno={i > 0}
                    estado={props.carrinho[t.id]}
                    aoAdicionar={props.aoAdicionar}
                  />
                ) : (
                  <span class="sem-estoque">Sem estoque nesta loja</span>
                )}
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  const nome = nomeProprio(r.tom);
  return (
    <>
      <Titulo>Seu tom {nesta}</Titulo>
      <div class="destaque">
        <VisualDoTom tom={r.tom} foto={produto?.imagem} />
        <div class="destaque-texto">
          <p class="tom-grande">{r.tom.codigo}</p>
          {nome ? <p class="tom-nome-grande">{nome}</p> : null}
          <Confianca nivel={r.confianca} />
        </div>
      </div>
      {!r.tom.em_estoque ? <p class="aviso-estoque">{avisoSemEstoque(r.tom, r.alternativas)}</p> : null}
      <p class="porque">{r.porque}</p>
      {r.alternativas.length > 0 ? (
        <>
          <h2 class="subtitulo">Também pode servir</h2>
          <ul class="alternativas">
            {r.alternativas.map((a) => (
              <li key={a.tom.id} class="alternativa">
                <Swatch tom={a.tom} tamanho="m" />
                <span class="alternativa-texto">
                  <strong>{nomeDoTom(a.tom)}</strong>
                  <span>{a.motivo}</span>
                  {!a.tom.em_estoque ? <span class="sem-estoque">Sem estoque nesta loja</span> : null}
                </span>
                {podeAdicionar(a.tom) ? (
                  <BotaoCarrinho
                    tom={a.tom}
                    texto="Adicionar"
                    contorno
                    estado={props.carrinho[a.tom.id]}
                    aoAdicionar={props.aoAdicionar}
                  />
                ) : null}
              </li>
            ))}
          </ul>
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
  aoIr: (destino: DestinoDoWidget) => void;
}) {
  const r = props.resposta.resultado;
  const [carrinho, setCarrinho] = useState<Record<string, EstadoCarrinho>>({});
  const [noCarrinho, setNoCarrinho] = useState<TomRecomendado | null>(null);
  const [aviso, setAviso] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [apagando, setApagando] = useState(false);
  const botaoApagar = useRef<HTMLButtonElement>(null);
  const botaoPedirApagar = useRef<HTMLButtonElement>(null);
  const botaoIrCarrinho = useRef<HTMLButtonElement>(null);
  const primeiraVez = useRef(true);

  // A confirmação troca os botões de lugar: o foco vai para o botão de apagar e volta ao cancelar.
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    (confirmarApagar ? botaoApagar : botaoPedirApagar).current?.focus();
  }, [confirmarApagar]);

  // O botão de adicionar some com a confirmação: o foco vai para "Ir para o carrinho".
  useEffect(() => {
    if (noCarrinho) botaoIrCarrinho.current?.focus();
  }, [noCarrinho]);

  const adicionar = async (tom: TomRecomendado) => {
    setCarrinho((c) => ({ ...c, [tom.id]: "enviando" }));
    setAviso(avisoDoCarrinho("enviando", tom));
    const res = await props.aoCarrinho(tom);
    const estado: EstadoCarrinho = res.ok ? "ok" : res.erro;
    setCarrinho((c) => ({ ...c, [tom.id]: estado }));
    if (estado === "ok") {
      setAviso("");
      setNoCarrinho(tom);
    } else setAviso(avisoDoCarrinho(estado, tom));
  };

  const apagar = async () => {
    setApagando(true);
    const ok = await props.aoApagar();
    setApagando(false);
    if (!ok) setAviso("Não deu para apagar seus dados agora. Confira a conexão e tente de novo.");
  };

  let acoes = null;
  if (noCarrinho) {
    acoes = (
      <>
        <p class="confirmacao" role="status">
          <IconeCheck />
          <span>
            <strong>{nomeDoTom(noCarrinho)}</strong> adicionado ao carrinho
          </span>
        </p>
        <button ref={botaoIrCarrinho} class="botao" type="button" onClick={() => props.aoIr({ tipo: "carrinho" })}>
          Ir para o carrinho
        </button>
        <button class="botao discreto" type="button" onClick={props.aoFechar}>
          Continuar comprando
        </button>
      </>
    );
  } else if (r.tipo === "tom" && podeAdicionar(r.tom)) {
    acoes = (
      <BotaoCarrinho tom={r.tom} texto={props.textoCarrinho} estado={carrinho[r.tom.id]} aoAdicionar={adicionar} />
    );
  } else if (r.tipo === "sem_tom" && r.outra_linha?.handle) {
    const outra = r.outra_linha;
    acoes = (
      <button
        class="botao"
        type="button"
        onClick={() => props.aoIr({ tipo: "produto", handle: outra.handle as string })}
      >
        Ver a {outra.nome}
        <IconeSeguir />
      </button>
    );
  }

  return (
    <Moldura altura="cheia" aoFechar={props.aoFechar} acoes={acoes}>
      <Corpo resultado={r} textoCarrinho={props.textoCarrinho} carrinho={carrinho} aoAdicionar={adicionar} />
      <p class="aviso" role="status">
        {aviso}
      </p>
      {confirmarApagar ? (
        <div class="confirmar-apagar">
          <p id="tone-confirmar">
            Apagar suas respostas e os tons indicados para você nesta loja? Não dá para desfazer.
          </p>
          <div class="lado-a-lado">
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
            <button class="botao contorno" type="button" onClick={() => setConfirmarApagar(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div class="links-perfil">
          <button class="link-botao" type="button" onClick={props.aoRefazer}>
            Começar de novo
          </button>
          <button ref={botaoPedirApagar} class="link-botao" type="button" onClick={() => setConfirmarApagar(true)}>
            Apagar meus dados
          </button>
        </div>
      )}
    </Moldura>
  );
}
