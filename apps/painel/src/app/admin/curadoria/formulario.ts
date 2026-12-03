// O formulário de um Tom na Curadoria de cor (issue #32) para o contrato do
// `PUT /v1/painel/admin/curadoria/tons/{id}`, rótulos e frases de erro. Sem Next, para testar sem
// servidor.
import type { AlertaDoTom, CorpoTomDaCuradoria, OrigemDaCor, Subtom } from "@tone/contracts";
import { CorpoTomDaCuradoria as Esquema } from "@tone/contracts";

export const ROTULO_SUBTOM: Record<Subtom, string> = {
  frio: "Frio",
  neutro: "Neutro",
  quente: "Quente",
  oliva: "Oliva",
};

export const ROTULO_ORIGEM: Record<OrigemDaCor, string> = {
  swatch: "Swatch (tirada da imagem)",
  catalogo: "Catálogo da loja",
  manual: "Manual (de uma fonte publicada)",
  medicao: "Medição (colorímetro)",
};

export const ROTULO_ALERTA: Record<AlertaDoTom, string> = {
  sem_cor: "Sem Cor de referência: a tone não recomenda este Tom",
  sem_profundidade: "Sem Profundidade: vale a posição na Linha",
  sem_subtom: "Sem Subtom: vale neutro",
  l_fora_da_ordem: "L* fora da ordem: mais claro que um Tom mais raso",
};

const CAMPO_INVALIDO: Partial<Record<keyof CorpoTomDaCuradoria, string>> = {
  nome: "O nome tem no máximo 80 caracteres.",
  ean: "O EAN tem de 8 a 14 dígitos, sem espaço.",
  profundidade: "A Profundidade vai de 0 (mais clara) a 1 (mais escura).",
  cor: "A cor é um hex como #c8a080, com origem e confiança de 0 a 1.",
  swatch_url: "A imagem do swatch precisa de um endereço https.",
};
const CONFIRA = "Confira os campos e tente de novo.";

const texto = (dados: FormData, nome: string) => {
  const v = dados.get(nome);
  return typeof v === "string" ? v.trim() : "";
};

/** Número com vírgula ou ponto; vazio vira `null`, e texto que não é número vira `NaN` (inválido). */
const numero = (v: string) => (v === "" ? null : Number(v.replace(",", ".")));

/** O formulário na forma do contrato; vazio vira nulo. Sem hex, o Tom fica sem Cor de referência. */
export function tomDoFormulario(dados: FormData): unknown {
  const hex = texto(dados, "hex").toLowerCase();
  return {
    nome: texto(dados, "nome") || null,
    ean: texto(dados, "ean") || null,
    profundidade: numero(texto(dados, "profundidade")),
    subtom: texto(dados, "subtom") || null,
    cor: hex
      ? {
          hex: hex.startsWith("#") ? hex : `#${hex}`,
          origem: texto(dados, "origem"),
          confianca: numero(texto(dados, "confianca")),
        }
      : null,
    swatch_url: texto(dados, "swatch_url") || null,
  };
}

/** Confere o formulário; devolve o corpo pronto ou a frase do primeiro problema. */
export function conferirTom(dados: FormData): { ok: true; corpo: CorpoTomDaCuradoria } | { ok: false; erro: string } {
  const r = Esquema.safeParse(tomDoFormulario(dados));
  if (r.success) return { ok: true, corpo: r.data };
  const campo = r.error.issues[0]?.path[0] as keyof CorpoTomDaCuradoria | undefined;
  return { ok: false, erro: (campo && CAMPO_INVALIDO[campo]) ?? CONFIRA };
}

const decimal = (casas: number) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const umaCasa = decimal(1);
const duasCasas = decimal(2);

/** L* com uma casa (ex.: "68,4"). */
export const formatarL = (l: number) => umaCasa.format(l);
/** Confiança ou Profundidade com duas casas (ex.: "0,85"); `null` vira "—". */
export const formatarFracao = (n: number | null) => (n === null ? "—" : duasCasas.format(n));
