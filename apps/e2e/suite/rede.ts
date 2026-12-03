// O "DNS + TLS" da suíte: as origens HTTPS da API e da Loja de mentira não existem na máquina, então
// o Playwright intercepta cada requisição a elas. A da API vai, sem mudança de método, corpo ou
// cabeçalhos (o `Origin` incluso), para a API local; a resposta dela volta inteira ao navegador, com
// CORS e CSP. A da Loja de mentira é atendida por suite/loja.ts. Para o navegador, são duas origens
// HTTPS públicas, como em produção.
import type { BrowserContext, Route } from "@playwright/test";
import { API_LOCAL, API_URL, LOJA_DE_MENTIRA, LOJA_URL } from "./ambiente.ts";
import { criarLoja, type PedidoNaLoja, type RespostaDaLoja } from "./loja.ts";

/** Repassa a requisição interceptada para a API local e devolve a resposta dela. */
export async function encaminharParaApi(route: Route): Promise<void> {
  const url = new URL(route.request().url());
  try {
    const resposta = await route.fetch({ url: `${API_LOCAL}${url.pathname}${url.search}`, maxRedirects: 0 });
    await route.fulfill({ response: resposta });
  } catch (e) {
    await route.abort().catch(() => {});
    // A página fechou ou o teste acabou com a requisição no meio do caminho: nada a fazer. Qualquer
    // outra falha (a API local caiu, por exemplo) não pode passar por "falha segura" em silêncio.
    if (!/closed|disposed|test ended/i.test((e as Error).message)) {
      throw new Error(`API local não respondeu ${url.pathname} (veja apps/e2e/logs/api.log)`, { cause: e });
    }
  }
}

const atenderNa = (loja: (pedido: PedidoNaLoja) => RespostaDaLoja) => async (route: Route) => {
  const req = route.request();
  const r = loja({ metodo: req.method(), caminho: new URL(req.url()).pathname, corpo: req.postData() });
  await route.fulfill({ status: r.status, headers: r.headers, body: r.body }).catch(() => {});
};

export async function ligarRede(contexto: BrowserContext): Promise<void> {
  await contexto.route(`${API_URL}/**`, encaminharParaApi);
  if (LOJA_DE_MENTIRA) await contexto.route(`${LOJA_URL}/**`, atenderNa(criarLoja()));
}
