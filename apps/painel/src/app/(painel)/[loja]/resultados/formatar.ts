// Números de Resultados para a tela, em pt-BR. Null é "amostra pequena" (RF-805): a célula juntou
// menos de 20 Clientes e não mostra número.

import type { RespostaResultados } from "@tone/contracts";
import { AMOSTRA_PEQUENA } from "@/lib/amostra.ts";

export { AMOSTRA_PEQUENA };

const inteiro = new Intl.NumberFormat("pt-BR");
const fracao = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pontos = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatarInteiro(n: number | null): string {
  return n === null ? AMOSTRA_PEQUENA : inteiro.format(n);
}

export function formatarFracao(n: number | null): string {
  return n === null ? AMOSTRA_PEQUENA : fracao.format(n);
}

export function formatarMoeda(n: number | null, moeda: string): string {
  if (n === null) return AMOSTRA_PEQUENA;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda }).format(n);
}

/** Sinal do valor já arredondado para a tela: o que aparece como zero fica sem sinal. */
const sinal = (arredondado: number) => (arredondado > 0 ? "+" : arredondado < 0 ? "−" : "");

/** Diferença de frações em pontos percentuais, com sinal: "+3,2 p.p.". */
export function formatarPontos(diferenca: number): string {
  const decimos = Math.round(diferenca * 1000);
  return `${sinal(decimos)}${pontos.format(Math.abs(decimos) / 10)} p.p.`;
}

/** Diferença de moeda com sinal: "+R$ 1,20". */
export function formatarMoedaComSinal(diferenca: number, moeda: string): string {
  const centavos = Math.round(diferenca * 100);
  return `${sinal(centavos)}${formatarMoeda(Math.abs(centavos) / 100, moeda)}`;
}

/** A frase que resume o Uplift de conversão pelo intervalo de confiança. */
export function conclusaoDoUplift(intervalo: { baixo: number; alto: number } | null): string {
  if (!intervalo) return "Ainda não há Visitantes suficientes nos dois grupos para comparar.";
  if (intervalo.baixo > 0) return "Quem pode ver a tone converte mais que o Grupo de controle.";
  if (intervalo.alto < 0) return "Quem pode ver a tone converte menos que o Grupo de controle.";
  return "Ainda não dá para dizer se a tone muda a conversão: o intervalo inclui zero.";
}

/** `AAAA-MM-DD` → "1 de nov. de 2026". */
export function formatarData(data: string): string {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${data}T00:00:00Z`),
  );
}

type Funil = RespostaResultados["funil"];

const ROTULO_DO_FUNIL: Record<keyof Funil, string> = {
  expostos: "Viram o Botão ou o Selo",
  aberturas: "Abriram a tone",
  recomendacoes: "Receberam Recomendação",
  carrinho: "Adicionaram ao carrinho",
  pedidos_atribuidos: "Pedidos atribuídos",
  receita: "Receita dos Pedidos atribuídos",
};

/** Os passos do funil como indicadores, na ordem pedida (todos, por padrão). */
export function indicadoresDoFunil(
  f: Funil,
  moeda: string,
  passos = Object.keys(ROTULO_DO_FUNIL) as (keyof Funil)[],
): { rotulo: string; valor: string }[] {
  return passos.map((p) => ({
    rotulo: ROTULO_DO_FUNIL[p],
    valor: p === "receita" ? formatarMoeda(f.receita, moeda) : formatarInteiro(f[p]),
  }));
}

/** Algum passo do funil caiu na regra dos 20 Clientes (RF-805)? */
export const funilTemEscondido = (f: Funil) => Object.values(f).some((v) => v === null);
