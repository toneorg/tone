// O formulário de Aparência (issue #30) para o contrato do `PUT /v1/painel/aparencia`, e a frase de
// erro da validação. Sem Next, para testar sem servidor.
import { type AparenciaDaLoja, CHAVES_DE_TEXTO, type CorpoAparencia, CorpoAparencia as Esquema } from "@tone/contracts";
import { campoDoTexto, FALTA_CONTRASTE, FONTE_GOOGLE_INVALIDA, FONTE_INVALIDA } from "./campos.ts";

type CorpoValido = Omit<AparenciaDaLoja, "fonte_google" | "fotos_das_ancoras"> & {
  fonte_google?: string | null;
  fotos_das_ancoras?: boolean;
};

const CONFIRA = "Confira os campos e tente de novo.";

const texto = (dados: FormData, nome: string) => {
  const v = dados.get(nome);
  return typeof v === "string" ? v : "";
};

/** O que o formulário mandou, na forma do contrato (a validação é do `CorpoAparencia`). */
export function aparenciaDoFormulario(dados: FormData): CorpoAparencia {
  return {
    cor_primaria: texto(dados, "cor_primaria"),
    cor_texto_primaria: texto(dados, "cor_texto_primaria"),
    fonte: texto(dados, "fonte"),
    fonte_google: texto(dados, "fonte_google"),
    raio_px: Number(texto(dados, "raio_px")),
    textos: Object.fromEntries(CHAVES_DE_TEXTO.map((k) => [k, texto(dados, campoDoTexto(k))])),
    posicao: texto(dados, "posicao") as CorpoAparencia["posicao"],
    fotos_das_ancoras: dados.get("fotos_das_ancoras") === "sim",
  };
}

/** Confere o formulário; devolve o corpo pronto ou a frase do primeiro problema. */
export function conferirAparencia(a: CorpoAparencia): { ok: true; corpo: CorpoValido } | { ok: false; erro: string } {
  const r = Esquema.safeParse(a);
  if (r.success) return { ok: true, corpo: r.data };
  const [problema] = r.error.issues;
  if (problema?.message === "contraste_insuficiente") return { ok: false, erro: FALTA_CONTRASTE };
  if (problema?.path[0] === "fonte") return { ok: false, erro: FONTE_INVALIDA };
  if (problema?.path[0] === "fonte_google") return { ok: false, erro: FONTE_GOOGLE_INVALIDA };
  return { ok: false, erro: CONFIRA };
}
