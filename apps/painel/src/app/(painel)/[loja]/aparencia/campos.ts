// Nomes de campo e frases do formulário de Aparência, sem zod: o formulário roda no navegador.
import { CONTRASTE_MINIMO } from "@tone/contracts/tema";

/** Nome do campo de cada texto no formulário. */
export const campoDoTexto = (chave: string) => `texto_${chave}`;

export const FALTA_CONTRASTE = `O texto do Botão precisa de mais contraste com a cor do Botão (mínimo de ${CONTRASTE_MINIMO.toLocaleString("pt-BR")}:1), para todo mundo conseguir ler.`;
export const FONTE_INVALIDA =
  "Escreva só o nome da fonte, sem acentos (ex.: Host Grotesk, sans-serif), ou deixe em branco.";
export const FONTE_GOOGLE_INVALIDA =
  "Escolha uma fonte da lista do Google Fonts, com o nome igual ao da lista, ou deixe em branco.";
/** Quanto a loja demora a mostrar a Aparência nova: o cache de `/l/{loja}.js` (`max-age=300`). */
export const SALVO = "Aparência salva. A loja mostra a nova em até 5 minutos.";
