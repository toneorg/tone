// A Loja de mentira: uma vitrine Shopify (Online Store 2.0) mínima em `LOJA_URL`, atendida pelo
// próprio Playwright (suite/rede.ts). Tem o que o loader usa de uma loja de verdade:
//  - PDP em `/products/{handle}` com `ShopifyAnalytics.meta`, `Shopify.routes.root`, o formulário
//    `form[action="/cart/add"]` e os espaços que o app block reserva (`[data-tone-botao]`, `[data-tone-selo]`);
//  - a Ajax API do carrinho: `GET /cart.js`, `POST /cart/add.js` (422 para Variante desconhecida) e
//    `POST /cart/update.js` (`attributes`). Cada contexto do navegador (uma Cliente) tem a sua Loja e o
//    seu carrinho; o cookie `cart` só existe porque o loader o lê para saber quando o carrinho mudou;
//  - o script da própria Loja, que liga o "Adicionar ao carrinho" do tema e marca `window.__lojaOk`.
//    É por ele que a falha segura confere que a página continua funcionando.
import { randomUUID } from "node:crypto";
import { API_URL } from "./ambiente.ts";
import { LOJA, PRODUTOS, type Produto } from "./semente.ts";

export type PedidoNaLoja = { metodo: string; caminho: string; corpo: string | null };
export type RespostaDaLoja = { status: number; headers: Record<string, string>; body: string };

type Linha = { id: number; quantity: number; properties: Record<string, string> };
type Carrinho = { token: string; items: Linha[]; attributes: Record<string, string> };

const variantes = new Set(PRODUTOS.flatMap((p) => p.tons.map((t) => Number(t.variante))));

const json = (status: number, dado: unknown, headers: Record<string, string> = {}): RespostaDaLoja => ({
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...headers },
  body: JSON.stringify(dado),
});

const html = (status: number, corpo: string): RespostaDaLoja => ({
  status,
  headers: { "content-type": "text/html; charset=utf-8" },
  body: corpo,
});

/** O script do tema: o botão nativo usa a mesma Ajax API. Qualquer erro dele vai para o console. */
const SCRIPT_DA_LOJA = `
document.querySelector('form[action="/cart/add"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = Number(new FormData(e.currentTarget).get("id"));
  const r = await fetch(window.Shopify.routes.root + "cart/add.js", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ id, quantity: 1 }] }),
  });
  if (!r.ok) throw new Error("loja: carrinho recusou");
  document.getElementById("status-loja").textContent = "Item adicionado à sacola.";
});
window.__lojaOk = true;
`;

function pdp(p: Produto): string {
  const opcoes = p.tons.map((t) => `<option value="${t.variante}">${t.codigo} ${t.nome}</option>`).join("");
  const meta = {
    page: { pageType: "product", resourceType: "product", resourceId: Number(p.externoId) },
    product: { id: Number(p.externoId) },
  };
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.titulo} – ${LOJA.nome}</title>
<script>
window.Shopify = { shop: "${LOJA.slug}.myshopify.com", routes: { root: "/" } };
window.ShopifyAnalytics = { meta: ${JSON.stringify(meta)} };
</script>
<script async src="${API_URL}/l/${LOJA.slug}.js"></script>
</head>
<body style="margin:0;font-family:sans-serif">
<header style="padding:12px 16px;border-bottom:1px solid #ddd">${LOJA.nome}</header>
<main style="padding:16px">
  <h1>${p.titulo}</h1>
  <p>R$ 89,90</p>
  <form action="/cart/add" method="post">
    <label>Tom <select name="id">${opcoes}</select></label>
    <button type="submit" id="adicionar-loja">Adicionar à sacola</button>
  </form>
  <div data-tone-botao style="min-height:48px"></div>
  <div data-tone-selo style="min-height:44px"></div>
  <p id="status-loja" role="status"></p>
  <p>Base de longa duração com acabamento ${p.titulo.split(" ")[1]?.toLowerCase()}.</p>
</main>
<script>${SCRIPT_DA_LOJA}</script>
</body>
</html>`;
}

function lerCorpo(corpo: string | null): Record<string, unknown> {
  try {
    const v = JSON.parse(corpo ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

const comoJson = (c: Carrinho) => ({
  token: c.token,
  item_count: c.items.reduce((n, i) => n + i.quantity, 0),
  items: c.items,
  attributes: c.attributes,
});

function adicionar(c: Carrinho, corpo: Record<string, unknown>): RespostaDaLoja {
  const itens = Array.isArray(corpo.items) ? (corpo.items as Record<string, unknown>[]) : [corpo];
  const novos: Linha[] = [];
  for (const item of itens) {
    const id = Number(item.id);
    if (!variantes.has(id)) return json(422, { status: 422, message: "Cart Error", description: "Variante esgotada" });
    const quantity = Number(item.quantity ?? 1);
    const properties = (item.properties ?? {}) as Record<string, string>;
    novos.push({ id, quantity, properties });
  }
  c.items.push(...novos);
  return json(200, { items: novos });
}

/** Uma Loja de mentira com um carrinho vazio; devolve quem atende as requisições a ela. */
export function criarLoja(): (pedido: PedidoNaLoja) => RespostaDaLoja {
  const carrinho: Carrinho = { token: randomUUID(), items: [], attributes: {} };
  return (pedido) => {
    const resposta = rotear(pedido, carrinho);
    if (resposta.headers["content-type"]?.startsWith("text/html"))
      resposta.headers["set-cookie"] = `cart=${carrinho.token}; Path=/; Secure; SameSite=Lax`;
    return resposta;
  };
}

function rotear(pedido: PedidoNaLoja, carrinho: Carrinho): RespostaDaLoja {
  const { metodo, caminho } = pedido;
  const produto = /^\/products\/([^/?#]+)/.exec(caminho)?.[1];
  if (metodo === "GET" && produto) {
    const p = PRODUTOS.find((x) => x.handle === produto);
    return p ? html(200, pdp(p)) : html(404, "<h1>Produto não encontrado</h1>");
  }
  if (metodo === "GET" && caminho === "/cart.js") return json(200, comoJson(carrinho));
  if (metodo === "POST" && caminho === "/cart/add.js") return adicionar(carrinho, lerCorpo(pedido.corpo));
  if (metodo === "POST" && caminho === "/cart/update.js") {
    const attributes = lerCorpo(pedido.corpo).attributes;
    if (attributes && typeof attributes === "object") Object.assign(carrinho.attributes, attributes);
    return json(200, comoJson(carrinho));
  }
  if (metodo === "GET" && caminho === "/favicon.ico") return { status: 204, headers: {}, body: "" };
  return html(404, "<h1>Página não encontrada</h1>");
}
