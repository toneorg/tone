// Uma Loja de mentira que faz o papel do loader: abre o Widget num iframe que
// cobre a página, responde `pronto` com `iniciar` e `carrinho` com `carrinho_resultado`, e guarda
// tudo o que o Widget mandou. Como o loader deve fazer, põe o foco no iframe ao abrir.
// A API (http://api.tone.test) é simulada com dados fixos.

import type { Page, Route } from "@playwright/test";
import type { RespostaAncoras, RespostaRecomendacao, TomRecomendado } from "@tone/contracts";

export const API = "http://api.tone.test";
export const LINHA = "11111111-1111-4111-8111-111111111111";
export const VISITANTE = "visitante_e2e_1";

const tom = (n: number, codigo: string, nome: string, hex: string, emEstoque = true): TomRecomendado => ({
  id: `22222222-2222-4222-8222-${String(n).padStart(12, "0")}`,
  codigo,
  nome,
  hex,
  swatch_url: null,
  variante: { id: `var-${codigo}`, sku: `SKU-${codigo}` },
  em_estoque: emEstoque,
});

export const TOM_230 = tom(1, "230", "Bege médio", "#c99a74");
export const TOM_220 = tom(2, "220", "Bege natural", "#d4a883");
export const TOM_240 = tom(3, "240", "Bege dourado", "#bf8c64", false);
export const TOM_FIT_120 = tom(4, "120", "Classic Ivory", "#e3bf9a");
export const TOM_FIT_220 = tom(5, "220", "Natural Beige", "#cf9f78");

export const ANCORAS: RespostaAncoras = {
  linhas: [
    {
      id: "33333333-3333-4333-8333-333333333333",
      nome: "Fit Me Matte",
      marca: "Maybelline",
      tons: [TOM_FIT_120, TOM_FIT_220],
    },
  ],
};

export const POR_ANCORA: RespostaRecomendacao = {
  id: "44444444-4444-4444-8444-000000000001",
  via: "ancora",
  perfil_salvo: true,
  resultado: {
    tipo: "tom",
    tom: TOM_230,
    confianca: "alta",
    porque: "Baseado na sua Fit Me 220, que é um pouco mais quente.",
    alternativas: [
      { tom: TOM_220, motivo: "Se você prefere mais claro." },
      { tom: TOM_240, motivo: "Se você prefere mais dourado." },
    ],
  },
};

export const POR_QUIZ: RespostaRecomendacao = {
  id: "44444444-4444-4444-8444-000000000002",
  via: "quiz",
  perfil_salvo: false,
  resultado: {
    tipo: "tons",
    tons: [TOM_230, TOM_220],
    confianca: "baixa",
    porque: "Pelas suas respostas, estes são os dois tons mais prováveis.",
  },
};

export const SEM_TOM: RespostaRecomendacao = {
  id: "44444444-4444-4444-8444-000000000003",
  via: "ancora",
  perfil_salvo: true,
  resultado: {
    tipo: "sem_tom",
    porque: "A sua Fit Me 120 é mais clara que o tom mais claro desta base.",
    outra_linha: {
      id: "55555555-5555-4555-8555-555555555555",
      nome: "Cover Up",
      marca: "Loja Teste",
      handle: "cover-up",
    },
  },
};

export interface Chamada {
  metodo: string;
  caminho: string;
  corpo: unknown;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

/** Simula a API e devolve a lista de chamadas que o Widget fez. */
export async function simularApi(
  page: Page,
  opcoes: { recomendacao?: RespostaRecomendacao | ((entrada: { tipo: string }) => RespostaRecomendacao | null) } = {},
): Promise<Chamada[]> {
  const chamadas: Chamada[] = [];
  await page.context().route(`${API}/**`, async (route: Route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const url = new URL(req.url());
    const corpo = req.postData() ? JSON.parse(req.postData() as string) : null;
    const caminho = url.pathname.replace("/v1/lojas/loja-teste", "") + url.search;
    chamadas.push({ metodo: req.method(), caminho, corpo });
    const json = (status: number, dado: unknown) =>
      route.fulfill({ status, headers: { ...CORS, "Content-Type": "application/json" }, body: JSON.stringify(dado) });
    if (url.pathname.endsWith("/ancoras")) return json(200, ANCORAS);
    if (url.pathname.endsWith("/eventos")) return json(202, { aceitos: 1 });
    if (url.pathname.endsWith("/perfil") && req.method() === "DELETE")
      return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname.endsWith("/recomendacoes")) {
      const r = opcoes.recomendacao;
      const resposta = typeof r === "function" ? r(corpo.entrada) : (r ?? POR_ANCORA);
      return resposta ? json(201, resposta) : json(404, { erro: "perfil_nao_encontrado", request_id: "e2e" });
    }
    return json(404, { erro: "nao_encontrado", request_id: "e2e" });
  });
  return chamadas;
}

const TEMA = { cor_primaria: "#7a1f3d", cor_texto_primaria: "#ffffff", fonte: null, raio_px: 10, textos: {} };
/** O produto da página, como o loader manda no `iniciar` (sem foto: a página de teste não tem og:image). */
export const PRODUTO = { nome: "Base Teste", imagem: null };

/**
 * Abre a página da Loja com o Widget no iframe. `widget` é a origem do Widget (o `baseURL`); a Loja
 * fica em `127.0.0.1`, outra origem na mesma máquina (o Chromium bloqueia iframe local dentro de
 * página pública, então um domínio `.test` não serve).
 */
export async function abrirLoja(page: Page, widget: string, abrirEm: "inicio" | "resultado" = "inicio") {
  const loja = `${widget.replace("localhost", "127.0.0.1")}/loja-de-mentira`;
  const src = `${widget}/?loja=loja-teste&visitante=${VISITANTE}&linha=${LINHA}`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Loja teste</title></head><body style="margin:0;font-family:sans-serif"><h1>Base Teste</h1>
<iframe id="tone" title="tone: descubra seu tom" src="${src}"
 style="position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent" allowtransparency="true" onload="this.contentWindow.focus()"></iframe>
<script>
  window.__mensagens = [];
  const origem = ${JSON.stringify(widget)};
  addEventListener("message", (e) => {
    if (e.origin !== origem || !e.data || e.data.tone !== 1) return;
    window.__mensagens.push(e.data);
    const responder = (m) => e.source.postMessage({ tone: 1, ...m }, origem);
    if (e.data.tipo === "pronto") responder({ tipo: "iniciar", tema: ${JSON.stringify(TEMA)}, abrir_em: ${JSON.stringify(abrirEm)}, produto: ${JSON.stringify(PRODUTO)} });
    if (e.data.tipo === "carrinho") responder({ tipo: "carrinho_resultado", pedido: e.data.pedido, ok: true });
    if (e.data.tipo === "fechar") document.getElementById("tone").remove();
  });
</script></body></html>`;
  await page.route(loja, (route) => route.fulfill({ status: 200, contentType: "text/html", body: html }));
  await page.goto(loja);
  return page.frameLocator("#tone");
}

/** O que o Widget mandou para o loader até agora. */
export const mensagens = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mensagens: Record<string, unknown>[] }).__mensagens);
