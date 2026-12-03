// Formulários da ferramenta do Admin tone (#31) → corpos da API, conferidos pelos contratos de
// `@tone/contracts`. Sem dependência do Next, para testar sem servidor.
import { ConfigDaLoja, CorpoImportacaoDeCatalogo, CorpoMapeamento, CorpoNovaLoja } from "@tone/contracts";

const texto = (dados: FormData, campo: string) => {
  const v = dados.get(campo);
  return typeof v === "string" ? v.trim() : "";
};

/** Número inteiro do campo; vazio vira `null`, lixo vira `NaN` (o contrato recusa). */
const inteiro = (dados: FormData, campo: string) => {
  const v = texto(dados, campo);
  return v === "" ? null : Number(v);
};

/** Domínios separados por linha, vírgula ou espaço; quem cola uma URL inteira fica só com o host. */
export function dominiosDoTexto(valor: string): string[] {
  return valor
    .split(/[\s,;]+/)
    .map((d) =>
      d
        .trim()
        .replace(/^[a-z]+:\/\//i, "")
        .replace(/[/?#].*$/, ""),
    )
    .filter(Boolean);
}

/** Os campos comuns à criação e à configuração (tudo menos slug e status). */
function camposDaLoja(dados: FormData) {
  const posicao = texto(dados, "seletor_posicao");
  return {
    nome: texto(dados, "nome"),
    dominios: dominiosDoTexto(texto(dados, "dominios")),
    plataforma: texto(dados, "plataforma"),
    controle_pct: inteiro(dados, "controle_pct"),
    faixa: texto(dados, "faixa"),
    faixa_teto: inteiro(dados, "faixa_teto"),
    seletores: {
      ...(texto(dados, "seletor_botao") ? { botao: texto(dados, "seletor_botao") } : {}),
      ...(posicao ? { posicao } : {}),
      ...(texto(dados, "seletor_produto") ? { produto: texto(dados, "seletor_produto") } : {}),
    },
  };
}

export function novaLojaDoFormulario(dados: FormData) {
  return CorpoNovaLoja.safeParse({ ...camposDaLoja(dados), slug: texto(dados, "slug").toLowerCase() });
}

export function configDoFormulario(dados: FormData) {
  return ConfigDaLoja.safeParse({ ...camposDaLoja(dados), status: texto(dados, "status") });
}

export function importacaoDoFormulario(dados: FormData) {
  const opcional = (campo: string) => texto(dados, campo) || undefined;
  const leitura = {
    titulo: opcional("titulo"),
    tons_por_produto: dados.get("tons_por_produto") === "on" ? true : undefined,
    codigo: opcional("codigo"),
    nome: opcional("nome"),
  };
  return texto(dados, "fonte") === "shopify_admin"
    ? CorpoImportacaoDeCatalogo.safeParse({ fonte: "shopify_admin", ...leitura })
    : CorpoImportacaoDeCatalogo.safeParse({
        fonte: "url",
        url: texto(dados, "url"),
        plataforma: opcional("plataforma"),
        ...leitura,
      });
}

/** `linha` e um campo `tom:{id da Variante}` por Variante (vazio = sem Tom). */
export function mapeamentoDoFormulario(dados: FormData) {
  const variantes: { id: string; tom: string | null }[] = [];
  for (const [campo, valor] of dados.entries()) {
    if (campo.startsWith("tom:") && typeof valor === "string") {
      variantes.push({ id: campo.slice(4), tom: valor || null });
    }
  }
  return CorpoMapeamento.safeParse({ linha: texto(dados, "linha") || null, variantes });
}
