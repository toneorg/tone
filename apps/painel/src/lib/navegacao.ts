// As seções e os endereços do painel, num lugar só: a barra lateral monta os grupos daqui, cada página
// tira daqui o título, a frase do que ela serve e a trilha (breadcrumb), e todo link, `redirect` e
// `revalidatePath` monta o endereço com as funções de baixo. Nome novo de seção: CONTEXT.md antes.
import {
  BarChart3,
  LayoutDashboard,
  type LucideIcon,
  Package,
  Palette,
  Pipette,
  Settings2,
  Store,
  SwatchBook,
  Users,
} from "lucide-react";

/** Os grupos da barra lateral, na ordem em que aparecem (a Visão geral fica acima deles, sem grupo). */
export const GRUPOS = ["Desempenho", "Loja", "Admin tone"] as const;
export type GrupoDaLoja = (typeof GRUPOS)[number];

export type SecaoDaLoja = {
  /** Pasta em `app/(painel)/[loja]/`; vazio é a Visão geral. */
  caminho: "" | "resultados" | "tons-e-ancoras" | "aparencia" | "equipe" | "configuracao" | "catalogo";
  nome: string;
  /** A frase sob o título: para que a página serve. */
  descricao: string;
  grupo: GrupoDaLoja | null;
  icone: LucideIcon;
  /** Só o Admin tone vê. */
  admin?: true;
};

export const SECOES_DA_LOJA: readonly SecaoDaLoja[] = [
  {
    caminho: "",
    icone: LayoutDashboard,
    nome: "Visão geral",
    descricao: "Se a tone está no ar na sua loja, o que falta e o resumo dos últimos 30 dias.",
    grupo: null,
  },
  {
    caminho: "resultados",
    icone: BarChart3,
    nome: "Resultados",
    descricao: "Quanto a tone muda a conversão e a receita, medido contra o Grupo de controle.",
    grupo: "Desempenho",
  },
  {
    caminho: "tons-e-ancoras",
    icone: SwatchBook,
    nome: "Tons e âncoras",
    descricao: "Os Tons que a tone mais recomenda, os que faltaram no estoque e as bases que as Clientes já usam.",
    grupo: "Desempenho",
  },
  {
    caminho: "aparencia",
    icone: Palette,
    nome: "Aparência e instalação",
    descricao: "Como o Botão e o Widget aparecem na loja, se a instalação está no ar e quanto da Faixa foi usado.",
    grupo: "Loja",
  },
  {
    caminho: "equipe",
    icone: Users,
    nome: "Equipe",
    descricao: "Quem da sua marca acessa o painel desta Loja.",
    grupo: "Loja",
  },
  {
    caminho: "configuracao",
    icone: Settings2,
    nome: "Configuração",
    descricao: "Status, domínios, Grupo de controle, Faixa e seletores do script. Só o time tone vê.",
    grupo: "Admin tone",
    admin: true,
  },
  {
    caminho: "catalogo",
    icone: Package,
    nome: "Catálogo",
    descricao: "Importação, Linhas ligadas e o mapeamento de produtos e Variantes. Só o time tone vê.",
    grupo: "Admin tone",
    admin: true,
  },
];

export function secaoDaLoja(caminho: SecaoDaLoja["caminho"]): SecaoDaLoja {
  const secao = SECOES_DA_LOJA.find((s) => s.caminho === caminho);
  if (!secao) throw new Error(`painel: seção desconhecida: ${caminho}`);
  return secao;
}

/** As abas das páginas que têm abas (`?aba=`); a primeira é a que abre sem `?aba=`. */
export const ABAS = {
  aparencia: ["aparencia", "instalacao", "consumo"],
  catalogo: ["linhas", "produtos"],
  curadoria: ["biblioteca", "lojas"],
} as const;
type PaginaComAbas = keyof typeof ABAS;
export type AbaDe<P extends PaginaComAbas> = (typeof ABAS)[P][number];

/** A aba pedida na URL, se a página tem essa aba; senão a primeira. */
export function abaDaUrl<P extends PaginaComAbas>(pagina: P, valor: unknown): AbaDe<P> {
  const abas: readonly string[] = ABAS[pagina];
  return (typeof valor === "string" && abas.includes(valor) ? valor : abas[0]) as AbaDe<P>;
}

const comAba = (caminho: string, aba?: string) => (aba ? `${caminho}?aba=${aba}` : caminho);

/** A lista de Lojas (Admin tone) ou a escolha de Loja (Lojista com mais de uma). */
export const CAMINHO_DAS_LOJAS = "/";

/** A Visão geral de uma Loja. */
export const caminhoDaLoja = (loja: string) => `/${loja}`;

/** Endereço de uma seção da Loja, com a aba quando a seção tem abas. */
export const caminhoDaSecao = <C extends SecaoDaLoja["caminho"]>(
  loja: string,
  caminho: C,
  aba?: C extends PaginaComAbas ? AbaDe<C> : never,
) => comAba(caminho ? `/${loja}/${caminho}` : caminhoDaLoja(loja), aba);

/** A Curadoria de cor (Admin tone), numa aba. */
export const caminhoDaCuradoria = (aba?: AbaDe<"curadoria">) => comAba("/admin/curadoria", aba);

/** As Linhas de uma Loja na Curadoria de cor. */
export const caminhoDaCuradoriaDaLoja = (loja: string) => `/admin/curadoria/lojas/${loja}`;

/** Os Tons de uma Linha na Curadoria de cor. */
export const caminhoDaLinha = (linha: string) => `/admin/curadoria/linhas/${linha}`;

/** O que o Admin tone vê na barra lateral fora de uma Loja (as Lojas e a Curadoria de cor). */
export const ITENS_DO_ADMIN = {
  lojas: { nome: "Lojas", href: CAMINHO_DAS_LOJAS, icone: Store },
  curadoria: { nome: "Curadoria de cor", href: caminhoDaCuradoria(), icone: Pipette },
} as const satisfies Record<string, { nome: string; href: string; icone: LucideIcon }>;
