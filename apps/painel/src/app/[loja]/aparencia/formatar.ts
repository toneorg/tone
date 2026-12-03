// Datas, meses e consumo da Faixa para a tela de Aparência e instalação, em pt-BR e no horário de
// Brasília.
import type { RespostaUso } from "@tone/contracts";

const momento = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
const mesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const inteiro = new Intl.NumberFormat("pt-BR");

/** "3 de dez. de 2026, 14:05", ou o texto de `nunca` quando não há data. */
export const formatarMomento = (iso: string | null, nunca: string) => (iso ? momento.format(new Date(iso)) : nunca);

/** `AAAA-MM` → "dezembro de 2026". */
export const formatarMes = (mes: string) => mesAno.format(new Date(`${mes}-01T00:00:00Z`));

export const formatarInteiro = (n: number) => inteiro.format(n);

/** O consumo do mês atual contra o teto da Faixa: fração (0 a 1+) e a frase. */
export function consumoDoMes(uso: RespostaUso): { fracao: number | null; frase: string } {
  const atual = uso.meses[0]?.recomendacoes_cobradas ?? 0;
  const cobradas = `${formatarInteiro(atual)} ${atual === 1 ? "Recomendação cobrada" : "Recomendações cobradas"}`;
  if (uso.teto === null) {
    const onde = uso.faixa === "piloto" ? "no Piloto" : `na Faixa ${uso.faixa}`;
    return { fracao: null, frase: `${cobradas} neste mês, sem teto ${onde}.` };
  }
  const fracao = atual / uso.teto;
  const frase = `${cobradas} de ${formatarInteiro(uso.teto)} da Faixa ${uso.faixa} neste mês.`;
  return { fracao, frase: fracao > 1 ? `${frase} Passou do teto: fale com o time tone sobre a Faixa.` : frase };
}
