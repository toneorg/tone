// Como "Tons e âncoras" escreve contagens e frações (RF-803, RF-805). Sem React, para testar sem
// renderizar.
import type { ClientesNaCelula, PeriodoDoPainel, TomDoPainel } from "@tone/contracts";
import { AMOSTRA_PEQUENA, formatarFracao, formatarInteiro } from "../resultados/formatar.ts";

const dia = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });

/** "1.234 Clientes"; `null` (menos de 20, RF-805) vira "amostra pequena". */
export function textoClientes(n: ClientesNaCelula): string {
  return n === null ? AMOSTRA_PEQUENA : `${formatarInteiro(n)} Clientes`;
}

/** "12,5%", como em Resultados; `null` vira "amostra pequena". */
export const textoFracao = formatarFracao;

/** "3 de novembro a 3 de dezembro" */
export function textoPeriodo({ de, ate }: PeriodoDoPainel): string {
  return `${dia.format(new Date(de))} a ${dia.format(new Date(ate))}`;
}

/** "110 Bege Claro", ou só "110" quando o Tom não tem nome. */
export function nomeDoTom(t: Pick<TomDoPainel, "codigo" | "nome">): string {
  return t.nome && t.nome !== t.codigo ? `${t.codigo} ${t.nome}` : t.codigo;
}

/** Largura da barra (0–100) frente ao maior número da lista; sem número, sem barra. */
export function larguraDaBarra(n: ClientesNaCelula, maior: number): number {
  return n === null || maior <= 0 ? 0 : Math.round((n / maior) * 100);
}

/** O maior número da lista (as de amostra pequena não contam). */
export function maiorDe(itens: { clientes: ClientesNaCelula }[]): number {
  return Math.max(0, ...itens.map((i) => i.clientes ?? 0));
}
