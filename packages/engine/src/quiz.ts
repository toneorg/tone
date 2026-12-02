// Quiz em palavras → 2 Tons (RF-204, RF-302). Nunca mostra escala, foto ou cor de pele: cada
// pergunta é texto, com "não sei". As respostas viram uma faixa de cor-alvo (L* da base na pele) e
// uma distribuição de Subtom; a faixa é só interna, nunca exibida nem guardada (RF-402).
// Perguntas e pesos de Subtom adaptados de toneorg/widget@542cd9e:core/questions.ts e core/profile.ts,
// sem a escala Monk e sem a foto.
import { corNaPele } from "./cor.ts";
import { COMPATIBILIDADE_DE_SUBTOM, compararPorId } from "./match.ts";
import type {
  AjusteDoPerfil,
  Linha,
  MotivoSemTomDoQuiz,
  RecomendacaoPorQuiz,
  RespostasDoQuiz,
  Subtom,
  Tom,
} from "./tipos.ts";
import { SUBTONS } from "./tipos.ts";

type IdDaPergunta = keyof RespostasDoQuiz;
type Valor<K extends IdDaPergunta> = NonNullable<RespostasDoQuiz[K]>;

export type OpcaoDoQuiz<K extends IdDaPergunta = IdDaPergunta> = { valor: Valor<K>; rotulo: string; dica?: string };
export type PerguntaDoQuiz<K extends IdDaPergunta = IdDaPergunta> = {
  id: K;
  titulo: string;
  ajuda?: string;
  opcoes: OpcaoDoQuiz<K>[];
};

const NAO_SEI = { valor: "nao_sei", rotulo: "Não sei" } as const;

/** As perguntas, na ordem em que o Widget mostra. No máximo 5, todas com "não sei". */
export const PERGUNTAS_DO_QUIZ: readonly [
  PerguntaDoQuiz<"sol">,
  PerguntaDoQuiz<"joias">,
  PerguntaDoQuiz<"basesFicam">,
  PerguntaDoQuiz<"tipoDePele">,
  PerguntaDoQuiz<"cobertura">,
] = [
  {
    id: "sol",
    titulo: "O que costuma acontecer quando você pega sol?",
    opcoes: [
      { valor: "queima", rotulo: "Fico vermelha e quase não bronzeio" },
      { valor: "queima_e_bronzeia", rotulo: "Fico vermelha e depois bronzeio" },
      { valor: "bronzeia", rotulo: "Bronzeio fácil" },
      { valor: "quase_nunca_queima", rotulo: "Quase nunca fico vermelha" },
      NAO_SEI,
    ],
  },
  {
    id: "joias",
    titulo: "Prateado ou dourado: o que fica mais bonito em você?",
    ajuda: "Se ajudar, olhe as veias do pulso na luz do dia: azuladas combinam com prateado; esverdeadas, com dourado.",
    opcoes: [
      { valor: "prateadas", rotulo: "Prateado" },
      { valor: "douradas", rotulo: "Dourado" },
      { valor: "as_duas", rotulo: "Os dois" },
      NAO_SEI,
    ],
  },
  {
    id: "basesFicam",
    titulo: "Quando uma base não dá certo em você, como ela costuma ficar?",
    opcoes: [
      { valor: "claras", rotulo: "Clara demais" },
      { valor: "escuras", rotulo: "Escura demais" },
      { valor: "alaranjadas", rotulo: "Alaranjada" },
      { valor: "acinzentadas", rotulo: "Acinzentada" },
      NAO_SEI,
    ],
  },
  {
    id: "tipoDePele",
    titulo: "Como sua pele fica ao longo do dia?",
    opcoes: [
      { valor: "oleosa", rotulo: "Oleosa", dica: "Brilha no rosto todo" },
      { valor: "mista", rotulo: "Mista", dica: "Brilha na testa, no nariz e no queixo" },
      { valor: "seca", rotulo: "Seca", dica: "Repuxa ou descama" },
      { valor: "normal", rotulo: "Normal", dica: "Nem brilha nem repuxa" },
      NAO_SEI,
    ],
  },
  {
    id: "cobertura",
    titulo: "Que cobertura você prefere?",
    opcoes: [
      { valor: "leve", rotulo: "Leve", dica: "Uniformiza sem esconder" },
      { valor: "media", rotulo: "Média" },
      { valor: "alta", rotulo: "Alta", dica: "Cobre manchas e marcas" },
      NAO_SEI,
    ],
  },
];

/** Guarda só as respostas bem formadas. O resto é descartado, nunca confiado. */
export function sanitizarRespostas(bruto: unknown): RespostasDoQuiz {
  const saida: Record<string, string> = {};
  if (!bruto || typeof bruto !== "object") return saida;
  const r = bruto as Record<string, unknown>;
  for (const pergunta of PERGUNTAS_DO_QUIZ) {
    const v = r[pergunta.id];
    if (typeof v === "string" && pergunta.opcoes.some((o) => o.valor === v)) saida[pergunta.id] = v;
  }
  return saida as RespostasDoQuiz;
}

// Valores iniciais, hipóteses a calibrar com Perguntas de acerto e Devoluções por tom.

/** Faixa de L* da base na pele (já com o escurecimento do swatch) para cada reação ao sol. */
const FAIXA_POR_SOL: Record<Valor<"sol">, { centro: number; meia: number }> = {
  queima: { centro: 76, meia: 10 },
  queima_e_bronzeia: { centro: 68, meia: 10 },
  bronzeia: { centro: 56, meia: 12 },
  quase_nunca_queima: { centro: 40, meia: 16 },
  // Sem resposta, a faixa cobre qualquer base: o Quiz nunca dá Sem tom por falta de informação.
  nao_sei: { centro: 55, meia: 45 },
};

/** Se as bases costumam ficar claras nela, o alvo desce em L* (mais escuro), e vice-versa. */
const DESLOCAMENTO_POR_BASES: Partial<Record<Valor<"basesFicam">, number>> = { claras: -4, escuras: 4 };

type Pesos = Record<Subtom, number>;

const PRIORI: Pesos = { frio: 0.3, neutro: 0.35, quente: 0.3, oliva: 0.05 };
const SEM_EVIDENCIA: Pesos = { frio: 1, neutro: 1, quente: 1, oliva: 1 };

const PESOS_POR_JOIAS: Record<Valor<"joias">, Pesos> = {
  prateadas: { frio: 2.2, neutro: 1, quente: 0.5, oliva: 0.6 },
  douradas: { frio: 0.5, neutro: 1, quente: 2, oliva: 1.8 },
  as_duas: { frio: 0.8, neutro: 1.8, quente: 0.8, oliva: 1.1 },
  nao_sei: SEM_EVIDENCIA,
};

const PESOS_POR_SOL: Record<Valor<"sol">, Pesos> = {
  queima: { frio: 1.5, neutro: 1, quente: 0.7, oliva: 0.6 },
  queima_e_bronzeia: { frio: 1, neutro: 1.3, quente: 1, oliva: 1 },
  bronzeia: { frio: 0.7, neutro: 1, quente: 1.5, oliva: 1.4 },
  quase_nunca_queima: { frio: 0.8, neutro: 1, quente: 1.3, oliva: 1.5 },
  nao_sei: SEM_EVIDENCIA,
};

/** Base alaranjada pede Subtom menos quente; acinzentada pede mais calor. */
const PESOS_POR_BASES: Record<Valor<"basesFicam">, Pesos> = {
  claras: SEM_EVIDENCIA,
  escuras: SEM_EVIDENCIA,
  alaranjadas: { frio: 1.4, neutro: 1.2, quente: 0.6, oliva: 1 },
  acinzentadas: { frio: 0.6, neutro: 0.9, quente: 1.4, oliva: 1.4 },
  nao_sei: SEM_EVIDENCIA,
};

/** Peso do Subtom vindo de uma Pergunta de acerto: é a evidência mais forte que o Quiz tem. */
const PESO_DO_SUBTOM_AJUSTADO = 3;

/** Probabilidade de cada Subtom dadas as respostas (e o ajuste do Perfil), somando 1. */
export function distribuicaoDeSubtom(respostas: RespostasDoQuiz, ajuste?: AjusteDoPerfil): Pesos {
  const evidencias = [
    PESOS_POR_JOIAS[respostas.joias ?? "nao_sei"],
    PESOS_POR_SOL[respostas.sol ?? "nao_sei"],
    PESOS_POR_BASES[respostas.basesFicam ?? "nao_sei"],
  ];
  const p = { ...PRIORI };
  for (const pesos of evidencias) for (const u of SUBTONS) p[u] *= pesos[u];
  if (ajuste?.subtom) p[ajuste.subtom] *= PESO_DO_SUBTOM_AJUSTADO;
  const total = SUBTONS.reduce((soma, u) => soma + p[u], 0);
  for (const u of SUBTONS) p[u] /= total;
  return p;
}

export type OpcoesDoQuiz = { escurecimentoSwatch?: number; ajuste?: AjusteDoPerfil };

type CandidatoDoQuiz = { tom: Tom; dentro: boolean; peso: number; l: number };

/** Na faixa primeiro, depois maior peso, depois id. */
function compararCandidatos(x: CandidatoDoQuiz, y: CandidatoDoQuiz): number {
  return Number(y.dentro) - Number(x.dentro) || y.peso - x.peso || compararPorId(x.tom, y.tom);
}

/** Subtom citado no porquê quando os dois Tons o têm e ele é claramente o mais provável. */
const MIN_SUBTOM_NO_PORQUE = 0.45;

function porqueDosTons(a: Tom, b: Tom, subtons: Pesos): string {
  const base = `Pelas suas respostas, o ${a.codigo} e o ${b.codigo} são os mais prováveis nesta base`;
  const mesmo = a.subtom === b.subtom && subtons[a.subtom] >= MIN_SUBTOM_NO_PORQUE;
  return mesmo ? `${base}, os dois de subtom ${a.subtom}.` : `${base}.`;
}

const PORQUE_SEM_TOM: Record<MotivoSemTomDoQuiz, string> = {
  linha_toda_mais_clara: "Pelas suas respostas, esta base não tem um tom para você: os tons dela são mais claros.",
  linha_toda_mais_escura: "Pelas suas respostas, esta base não tem um tom para você: os tons dela são mais escuros.",
};

/**
 * Os 2 Tons mais prováveis da Linha para as respostas do Quiz, sempre com Confiança baixa. Sem tom
 * só quando nenhum Tom cai na faixa estimada.
 */
export function recomendarPorQuiz(
  respostas: RespostasDoQuiz,
  linha: Linha,
  opcoes: OpcoesDoQuiz = {},
): RecomendacaoPorQuiz {
  if (linha.tons.length < 2) throw new Error("linha_com_menos_de_dois_tons");
  const faixa = FAIXA_POR_SOL[respostas.sol ?? "nao_sei"];
  const centro =
    faixa.centro + (DESLOCAMENTO_POR_BASES[respostas.basesFicam ?? "nao_sei"] ?? 0) + (opcoes.ajuste?.deltaL ?? 0);
  const subtons = distribuicaoDeSubtom(respostas, opcoes.ajuste);

  const candidatos = linha.tons
    .map((tom): CandidatoDoQuiz => {
      const l = corNaPele(tom.cor, opcoes.escurecimentoSwatch).l;
      const z = (l - centro) / faixa.meia;
      const compatibilidade = SUBTONS.reduce(
        (soma, u) => soma + subtons[u] * COMPATIBILIDADE_DE_SUBTOM[u][tom.subtom],
        0,
      );
      return { tom, l, dentro: Math.abs(z) <= 1, peso: Math.exp(-(z * z) / 2) * compatibilidade };
    })
    .sort(compararCandidatos);

  const [primeiro, segundo] = candidatos;
  if (!primeiro || !segundo) throw new Error("linha_com_menos_de_dois_tons");
  if (!primeiro.dentro) {
    const motivo = candidatos.every((c) => c.l > centro) ? "linha_toda_mais_clara" : "linha_toda_mais_escura";
    return { tipo: "sem_tom", motivo, porque: PORQUE_SEM_TOM[motivo] };
  }
  return {
    tipo: "tons",
    tons: [primeiro.tom, segundo.tom],
    confianca: "baixa",
    porque: porqueDosTons(primeiro.tom, segundo.tom, subtons),
  };
}
