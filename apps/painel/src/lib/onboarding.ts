// Os passos até o Botão estar no ar (Onboarding), para a Visão geral da Loja. Sem React, para testar
// sem renderizar. O Admin tone vê o caminho inteiro (catálogo, Curadoria de cor, publicação); a
// Lojista vê o que depende dela (a instalação) e o que o time tone está fazendo.
import type { RespostaConfigDaLoja, RespostaInstalacao } from "@tone/contracts";
import { formatarInteiro, formatarMomento, plural } from "./formatar.ts";
import { caminhoDaCuradoriaDaLoja, caminhoDaSecao } from "./navegacao.ts";
import { ROTULO_STATUS } from "./rotulos.ts";

export type PassoDoOnboarding = {
  titulo: string;
  /** O estado de agora, em números ou numa frase curta. */
  detalhe: string;
  feito: boolean;
  /** Para onde ir para fazer o passo (só aparece enquanto falta). */
  acao?: { rotulo: string; href: string };
};

/** O app Shopify ou o script no tema: o passo que só a loja faz. */
function passoDaInstalacao(slug: string, i: RespostaInstalacao): PassoDoOnboarding {
  const acao = { rotulo: "Ver instalação", href: caminhoDaSecao(slug, "aparencia", "instalacao") };
  const app = i.shopify;
  if (i.plataforma === "shopify") {
    if (!app || app.desinstalado_em) {
      return {
        titulo: "Instalar o app tone na Shopify",
        detalhe: app
          ? "O app foi desinstalado. Instale de novo pelo link do time tone."
          : "Abra o link de instalação que o time tone mandou.",
        feito: false,
        acao,
      };
    }
    if (app.reautorizar) {
      return {
        titulo: "Renovar a autorização do app",
        detalhe: "A Shopify pediu uma nova autorização: abra o app tone no admin da Shopify. O Botão continua no ar.",
        feito: false,
        acao,
      };
    }
    return {
      titulo: "App tone instalado na Shopify",
      detalhe: `Instalado em ${formatarMomento(app.instalado_em)} (${app.shop}).`,
      feito: true,
    };
  }
  return {
    titulo: "Script da tone no tema da loja",
    detalhe: i.ultimo_carregamento
      ? `Visto numa página de produto em ${formatarMomento(i.ultimo_carregamento)}.`
      : "O time tone cola o script no tema; ele aparece aqui no primeiro carregamento.",
    feito: i.ultimo_carregamento !== null,
    acao,
  };
}

function passoDaPublicacao(i: Pick<RespostaInstalacao, "status">, href?: string): PassoDoOnboarding {
  return {
    titulo: "Publicar a Loja",
    detalhe:
      i.status === "ativa"
        ? "Ativa: as Clientes veem o Botão nas páginas com Linha ligada."
        : `${ROTULO_STATUS[i.status]}: o Botão ainda não aparece para as Clientes.`,
    feito: i.status === "ativa",
    ...(href ? { acao: { rotulo: "Abrir Configuração", href } } : {}),
  };
}

/** Para a Lojista: o que depende dela e o andamento do trabalho do time tone. */
export function passosDaLojista(slug: string, i: RespostaInstalacao): PassoDoOnboarding[] {
  return [
    passoDaInstalacao(slug, i),
    {
      titulo: "Catálogo preparado pelo time tone",
      detalhe:
        i.produtos.com_botao > 0
          ? `${plural(i.produtos.com_botao, "produto", "produtos")} com Botão.`
          : "O time tone importa suas bases e faz a Curadoria de cor de cada Tom.",
      feito: i.produtos.com_botao > 0,
    },
    {
      titulo: "Botão visto na loja",
      detalhe: i.ultimo_carregamento
        ? `Último carregamento em ${formatarMomento(i.ultimo_carregamento)}.`
        : "Ainda nenhum carregamento numa página de produto com Linha.",
      feito: i.ultimo_carregamento !== null,
    },
    passoDaPublicacao(i),
  ];
}

/** Para o Admin tone: o Onboarding inteiro, cada passo com o caminho para fazê-lo. */
export function passosDoAdmin(
  slug: string,
  { catalogo: c }: Pick<RespostaConfigDaLoja, "catalogo">,
  i: RespostaInstalacao,
): PassoDoOnboarding[] {
  const catalogo = caminhoDaSecao(slug, "catalogo");
  return [
    {
      titulo: "Importar o catálogo",
      detalhe: `${plural(c.produtos, "produto", "produtos")}, ${plural(c.linhas, "Linha", "Linhas")}, ${plural(c.tons, "Tom", "Tons")}.`,
      feito: c.produtos > 0,
      acao: { rotulo: "Abrir Catálogo", href: catalogo },
    },
    {
      titulo: "Mapear produtos e Variantes",
      detalhe: `${formatarInteiro(c.variantes_mapeadas)} de ${plural(c.variantes, "Variante", "Variantes")} com Tom.`,
      feito: c.variantes > 0 && c.variantes_mapeadas === c.variantes,
      acao: { rotulo: "Mapear", href: catalogo },
    },
    {
      titulo: "Fazer a Curadoria de cor",
      detalhe: `${formatarInteiro(c.tons_com_cor)} de ${plural(c.tons, "Tom", "Tons")} com Cor de referência.`,
      feito: c.tons > 0 && c.tons_com_cor === c.tons,
      acao: { rotulo: "Abrir Curadoria", href: caminhoDaCuradoriaDaLoja(slug) },
    },
    {
      titulo: "Ligar uma Linha com cor",
      detalhe: `${formatarInteiro(c.linhas_ativas)} de ${plural(c.linhas, "Linha ligada", "Linhas ligadas")} · ${plural(c.produtos_no_ar, "produto", "produtos")} com Botão.`,
      feito: c.linhas_ativas > 0 && c.produtos_no_ar > 0,
      acao: { rotulo: "Ligar Linha", href: catalogo },
    },
    passoDaInstalacao(slug, i),
    passoDaPublicacao(i, caminhoDaSecao(slug, "configuracao")),
  ];
}
