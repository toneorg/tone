// Números e datas em pt-BR, no horário de Brasília, para qualquer tela do painel. Os formatadores
// de uma seção só (Resultados, Faixa) ficam na pasta dela.

const numero = new Intl.NumberFormat("pt-BR");
const dataEHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

/** 1234 → "1.234". */
export const formatarInteiro = (n: number) => numero.format(n);

/** "3 de dez. de 2026, 14:05", ou `nunca` quando não há data. */
export const formatarMomento = (iso: string | null, nunca = "") => (iso ? dataEHora.format(new Date(iso)) : nunca);

/** O número com a palavra no singular ou no plural: "1 produto", "3 produtos". */
export const plural = (n: number, um: string, varios: string) => `${formatarInteiro(n)} ${n === 1 ? um : varios}`;
