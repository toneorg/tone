// Quiz em palavras (RF-204): uma pergunta por tela, cada uma com "Não sei". Tocar numa opção responde
// e avança. As perguntas vêm de @tone/engine (PERGUNTAS_DO_QUIZ), as mesmas que a API aceita.
// Nunca mostra escala, foto ou cor de pele: só texto.
import { PERGUNTAS_DO_QUIZ, type RespostasDoQuiz } from "@tone/engine";
import { Moldura, Titulo } from "../ui.tsx";

export const TOTAL_DE_PERGUNTAS = PERGUNTAS_DO_QUIZ.length;

type Opcao = { valor: string; rotulo: string; dica?: string };

const NAO_SEI = "nao_sei";

export function Quiz(props: {
  indice: number;
  respostas: RespostasDoQuiz;
  aoResponder: (id: keyof RespostasDoQuiz, valor: string) => void;
  aoVoltar: () => void;
  aoFechar: () => void;
}) {
  const pergunta = PERGUNTAS_DO_QUIZ[props.indice];
  if (!pergunta) return null;
  const atual = props.respostas[pergunta.id];
  const opcoes = pergunta.opcoes as readonly Opcao[];
  const naoSei = opcoes.find((o) => o.valor === NAO_SEI);
  return (
    <Moldura
      key={pergunta.id}
      altura="cheia"
      aoVoltar={props.aoVoltar}
      aoFechar={props.aoFechar}
      progresso={{ atual: props.indice + 1, total: TOTAL_DE_PERGUNTAS }}
    >
      <Titulo>{pergunta.titulo}</Titulo>
      {pergunta.ajuda ? <p class="ajuda">{pergunta.ajuda}</p> : null}
      <ul class="opcoes" aria-label="Opções">
        {opcoes
          .filter((o) => o.valor !== NAO_SEI)
          .map((o) => (
            <li key={o.valor}>
              <button
                class={o.valor === atual ? "opcao escolhida" : "opcao"}
                type="button"
                aria-pressed={o.valor === atual}
                onClick={() => props.aoResponder(pergunta.id, o.valor)}
              >
                <span class="opcao-texto">
                  <span class="opcao-rotulo">{o.rotulo}</span>
                  {o.dica ? <span class="opcao-dica">{o.dica}</span> : null}
                </span>
                <span class="marcador" aria-hidden="true" />
              </button>
            </li>
          ))}
      </ul>
      {naoSei ? (
        <button
          class={atual === NAO_SEI ? "botao discreto nao-sei escolhida" : "botao discreto nao-sei"}
          type="button"
          aria-pressed={atual === NAO_SEI}
          onClick={() => props.aoResponder(pergunta.id, NAO_SEI)}
        >
          {naoSei.rotulo}
        </button>
      ) : null}
    </Moldura>
  );
}
