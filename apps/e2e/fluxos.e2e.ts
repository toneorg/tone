// Os fluxos do M2 na pilha de verdade (issue #20): Botão → consentimento → Âncora → resultado →
// carrinho; Selo inline em outra Linha; Pergunta de acerto (#25); Grupo de controle; falha segura com
// a API fora do ar, lenta ou com erro.
import type { FrameLocator, Page, Route } from "@playwright/test";
import type { Sql } from "postgres";
import { API_URL, LOJA_DE_MENTIRA } from "./suite/ambiente.ts";
import { encaminharParaApi } from "./suite/rede.ts";
import { ANCORA, GLOW, LOJA, MATTE, TOM_ESPERADO } from "./suite/semente.ts";
import {
  abrirPdp,
  botao,
  carrinho,
  expect,
  selo,
  test,
  usarVisitante,
  visitanteNoGrupo,
  widget,
} from "./suite/teste.ts";

/** Do Botão até o resultado, pela Âncora "Pele Perfeita N20", com consentimento. */
async function recomendarPelaAncora(page: Page): Promise<FrameLocator> {
  await botao(page).click();
  const w = widget(page);
  await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toBeVisible();
  await w.getByRole("checkbox", { name: /guardar minhas respostas/ }).check();
  await w.getByRole("button", { name: /^Já uso uma base/ }).click();
  await w.getByLabel("Marca ou nome da base").fill("pele perf");
  await w.getByRole("button", { name: new RegExp(ANCORA.linhaNome) }).click();
  await w.getByRole("radio", { name: `${ANCORA.tom.codigo} ${ANCORA.tom.nome}` }).check();
  await w.getByRole("button", { name: "Ver meu tom" }).click();
  await expect(w.getByRole("heading", { name: /^Seu tom na / })).toBeVisible();
  return w;
}

/** Tipos dos eventos do Visitante, na ordem em que a API gravou. */
const eventos = async (banco: Sql, visitante: string) =>
  (
    await banco<{ tipo: string; grupo: string }[]>`
      select tipo, grupo from public.eventos where loja_id = ${LOJA.id} and visitante_id = ${visitante} order by id`
  ).map((e) => `${e.tipo}:${e.grupo}`);

test("Botão → consentimento → Âncora → resultado → carrinho com _tone_rec e _tone_vid", async ({
  page,
  banco,
}, info) => {
  const visitante = visitanteNoGrupo("tone", info);
  await usarVisitante(page, visitante);
  await abrirPdp(page, MATTE);

  await expect(botao(page)).toBeVisible();
  const w = await recomendarPelaAncora(page);
  await expect(w.locator(".tom-grande")).toHaveText(TOM_ESPERADO.codigo);
  await expect(w.locator(".tom-nome-grande")).toHaveText(TOM_ESPERADO.nome);
  await expect(w.getByText("Confiança alta")).toBeVisible();

  await w.getByRole("button", { name: new RegExp(`^Adicionar ao carrinho.*${TOM_ESPERADO.codigo}`) }).click();
  await expect(
    w.getByRole("status").filter({ hasText: `${TOM_ESPERADO.codigo} ${TOM_ESPERADO.nome} adicionado ao carrinho` }),
  ).toBeVisible();

  // A Recomendação gravada, cobrada, com a Âncora (houve consentimento) e o Perfil salvo.
  const recs = await banco`
    select id, linha_id, tom_id, entrada, ancora_tom_id, cobrada from public.recomendacoes
    where loja_id = ${LOJA.id} and visitante_id = ${visitante}`;
  expect(recs).toHaveLength(1);
  const rec = recs[0] as { id: string };
  expect(rec).toMatchObject({
    linha_id: MATTE.linha,
    tom_id: TOM_ESPERADO.id,
    entrada: "ancora",
    ancora_tom_id: ANCORA.tom.id,
    cobrada: true,
  });
  const [perfil] = await banco`
    select ancora_tom_id from public.perfis where loja_id = ${LOJA.id} and visitante_id = ${visitante}`;
  expect(perfil).toEqual({ ancora_tom_id: ANCORA.tom.id });

  // O carrinho da Loja: a Variante do Tom recomendado com `_tone_rec` na linha, e os atributos.
  const c = await carrinho(page);
  expect(c.items).toEqual([{ id: Number(TOM_ESPERADO.variante), quantity: 1, properties: { _tone_rec: rec.id } }]);
  expect(c.attributes).toEqual({ _tone_vid: visitante, _tone_rec: rec.id });

  // Eventos do grupo tone, em lote (1 s) pelo sendBeacon.
  await expect
    .poll(() => eventos(banco, visitante))
    .toEqual(
      expect.arrayContaining(["botao_elegivel:tone", "botao_visto:tone", "widget_aberto:tone", "carrinho:tone"]),
    );
});

test("Selo inline em outra Linha depois da Recomendação abre o Widget no resultado", async ({ page, banco }, info) => {
  const visitante = visitanteNoGrupo("tone", info);
  await usarVisitante(page, visitante);
  await abrirPdp(page, MATTE);
  await expect(selo(page)).toHaveCount(0); // sem Perfil, sem Selo
  await recomendarPelaAncora(page);

  await abrirPdp(page, GLOW);
  await expect(botao(page)).toBeVisible();
  await expect(selo(page)).toContainText(/Seu tom nesta base:\s*\d{3}/);
  const codigo = /(\d{3})/.exec((await selo(page).textContent()) ?? "")?.[1];
  expect(GLOW.tons.map((t) => t.codigo)).toContain(codigo);

  await selo(page).click();
  const w = widget(page);
  await expect(w.getByRole("heading", { name: /^Seu tom na / })).toBeVisible();
  await expect(w.locator(".tom-grande")).toHaveText(codigo as string);
  await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toHaveCount(0);

  // A Recomendação na Base Glow saiu do Perfil (a Âncora da primeira), com o mesmo Tom do Selo.
  const tomDoSelo = GLOW.tons.find((t) => t.codigo === codigo)?.id;
  await expect
    .poll(
      async () =>
        await banco`
          select tom_id, ancora_tom_id from public.recomendacoes
          where loja_id = ${LOJA.id} and visitante_id = ${visitante} and linha_id = ${GLOW.linha}`,
    )
    .toEqual([{ tom_id: tomDoSelo, ancora_tom_id: ANCORA.tom.id }]);
  await expect.poll(() => eventos(banco, visitante)).toContain("selo_visto:tone");
});

/**
 * Um Pedido atribuído do Visitante com o Tom da Recomendação dele, com as datas deslocadas para trás
 * (o relógio simulado da suíte: a API usa a hora de agora, o banco diz quando foi o pedido).
 */
async function pedidoAtribuido(banco: Sql, visitante: string, dias: { pedido: number; entregue: number }) {
  const [rec] = await banco<{ id: string }[]>`
    select id from public.recomendacoes where loja_id = ${LOJA.id} and visitante_id = ${visitante}`;
  const [pedido] = await banco<{ id: string }[]>`
    insert into public.pedidos (loja_id, externo_id, origem, visitante_id, grupo, total, criado_em, entregue_em)
    values (${LOJA.id}, ${`e2e-${visitante}`}, 'shopify', ${visitante}, 'tone', 89.9,
      now() - make_interval(days => ${dias.pedido}), now() - make_interval(days => ${dias.entregue}))
    returning id`;
  await banco`
    insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
    select ${LOJA.id}, ${pedido?.id ?? null}, v.externo_id, v.id, 1, 89.9, ${rec?.id ?? null}
    from public.variantes_loja v where v.loja_id = ${LOJA.id} and v.externo_id = ${TOM_ESPERADO.variante}`;
  return pedido?.id as string;
}

/**
 * O Selo da Base Glow para a Âncora N20 (L* 70, quente): 130 (L* 72, quente) antes; com "mais clara"
 * (o alvo desce 3 em L*), 140 (L* 67, neutro). Na Base Matte o Subtom segura o 130 nos dois casos.
 */
const SELO_GLOW = { antes: GLOW.tons[2]?.codigo as string, depois: GLOW.tons[3]?.codigo as string };

const cartaoDeAcerto = (page: Page) => page.getByRole("region", { name: /^Como ficou a / });

/** Abre a PDP e devolve o status de `GET acerto/pendente` desta página. */
async function abrirPdpComAcerto(page: Page, p: typeof MATTE): Promise<number> {
  const pendente = page.waitForResponse((r) => r.url().includes("/acerto/pendente"));
  await abrirPdp(page, p);
  return (await pendente).status();
}

test("Pergunta de acerto: o cartão aparece em D+5 depois de entregue e a resposta muda o Selo inline", async ({
  page,
  banco,
}, info) => {
  const visitante = visitanteNoGrupo("tone", info);
  await usarVisitante(page, visitante);
  await abrirPdp(page, MATTE);
  await recomendarPelaAncora(page);

  // Entregue há 4 dias: ainda não pergunta.
  const pedido = await pedidoAtribuido(banco, visitante, { pedido: 8, entregue: 4 });
  expect(await abrirPdpComAcerto(page, GLOW)).toBe(404);
  await expect(selo(page)).toContainText(SELO_GLOW.antes);
  await expect(cartaoDeAcerto(page)).toHaveCount(0);

  // Cinco dias e uma hora depois de entregue: o cartão aparece, discreto no canto, sem esconder a página.
  await banco`update public.pedidos set entregue_em = now() - interval '5 days 1 hour' where id = ${pedido}`;
  await abrirPdp(page, GLOW);
  const cartao = cartaoDeAcerto(page);
  await expect(cartao).toBeVisible();
  await expect(cartao).toHaveAccessibleName(`Como ficou a ${MATTE.titulo} no tom ${TOM_ESPERADO.codigo}?`);
  await expect(selo(page)).toContainText(SELO_GLOW.antes);
  await expect(botao(page)).toBeVisible();
  const caixa = await cartao.boundingBox();
  expect(caixa && caixa.x + caixa.width).toBeLessThanOrEqual(360);
  const itens = async () =>
    await banco`
      select a.exibicoes, a.resposta, a.fechado from public.acertos a
      join public.pedido_itens i on i.id = a.pedido_item_id where i.pedido_id = ${pedido}`;
  await expect.poll(itens).toEqual([{ exibicoes: 1, resposta: null, fechado: false }]);

  // Pelo teclado: foco na resposta e Enter. "Mais clara que minha pele" leva o Perfil para mais escuro,
  // e o Selo da Base Glow passa do Tom quente mais perto da Âncora para o vizinho mais escuro.
  await cartao.getByRole("button", { name: "Mais clara que minha pele" }).focus();
  await page.keyboard.press("Enter");
  await expect(cartao.getByRole("status")).toHaveText("Obrigado por contar!");
  await expect.poll(itens).toEqual([{ exibicoes: 1, resposta: "mais_claro", fechado: false }]);
  await expect(selo(page)).toContainText(SELO_GLOW.depois);
  await expect(cartao).toHaveCount(0);

  // Respondida, não volta.
  expect(await abrirPdpComAcerto(page, GLOW)).toBe(404);
  await expect(selo(page)).toContainText(SELO_GLOW.depois);
  await expect(cartaoDeAcerto(page)).toHaveCount(0);
});

test("Pergunta de acerto: Esc fecha o cartão e o Pedido não pergunta mais", async ({ page, banco }, info) => {
  const visitante = visitanteNoGrupo("tone", info);
  await usarVisitante(page, visitante);
  await abrirPdp(page, MATTE);
  await recomendarPelaAncora(page);
  const pedido = await pedidoAtribuido(banco, visitante, { pedido: 9, entregue: 6 });

  await abrirPdp(page, MATTE);
  const cartao = cartaoDeAcerto(page);
  await cartao.getByRole("button", { name: "Ficou certo" }).focus();
  await page.keyboard.press("Escape");
  await expect(cartao).toHaveCount(0);
  await expect
    .poll(
      async () =>
        await banco`
          select a.fechado from public.acertos a
          join public.pedido_itens i on i.id = a.pedido_item_id where i.pedido_id = ${pedido}`,
    )
    .toEqual([{ fechado: true }]);

  expect(await abrirPdpComAcerto(page, MATTE)).toBe(404);
  await expect(cartaoDeAcerto(page)).toHaveCount(0);
});

test("Grupo de controle: sem Botão nem Selo (mesmo com Perfil), com botao_elegivel registrado", async ({
  page,
  banco,
}, info) => {
  const visitante = visitanteNoGrupo("controle", info);
  // Um Visitante do Grupo de controle que já tem Perfil: nem assim o Selo aparece (ADR 0006).
  await banco`insert into public.visitantes (loja_id, id, grupo) values (${LOJA.id}, ${visitante}, 'controle')`;
  await banco`
    insert into public.perfis (loja_id, visitante_id, consentido_em, ancora_tom_id)
    values (${LOJA.id}, ${visitante}, now(), ${ANCORA.tom.id})`;
  await usarVisitante(page, visitante);
  await abrirPdp(page, MATTE);

  // O loader decidiu (o evento sai depois da resposta da API) e o carrinho ganhou `_tone_vid`.
  await expect.poll(() => eventos(banco, visitante)).toEqual(["botao_elegivel:controle"]);
  await expect.poll(async () => (await carrinho(page)).attributes).toEqual({ _tone_vid: visitante });
  // Mais uma janela de lote (1 s): nenhum `botao_visto`/`selo_visto` chegou depois.
  await page.waitForTimeout(JANELA_DO_LOTE_MS);
  expect(await eventos(banco, visitante)).toEqual(["botao_elegivel:controle"]);
  await nadaDaTone(page);
  expect(await page.evaluate(() => (window as unknown as { tone?: { grupo: string } }).tone?.grupo)).toBe("controle");
});

/** O loader manda os eventos em lotes de 1 s (apps/loader/src/eventos.ts), com folga. */
const JANELA_DO_LOTE_MS = 1_500;

async function nadaDaTone(page: Page): Promise<void> {
  await expect(page.locator("[data-tone-host]")).toHaveCount(0);
  await expect(page.locator("[data-tone-selo-host]")).toHaveCount(0);
  await expect(page.locator("[data-tone-widget]")).toHaveCount(0);
}

/** Erros no console que não vêm da tone: os da página da Loja e exceções não tratadas. */
function errosDaLoja(page: Page): string[] {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // Requisições à API que falharam: o navegador as anota no console, não é código da Loja.
    if (m.location().url.startsWith(API_URL) || m.text().includes(API_URL)) return;
    erros.push(`console: ${m.text()} (${m.location().url})`);
  });
  return erros;
}

const atrasar = (ms: number) => async (route: Route) => {
  await new Promise((resolve) => setTimeout(resolve, ms));
  await encaminharParaApi(route);
};

const falhas: {
  nome: string;
  preparar: (page: Page) => Promise<unknown>;
  esperar: (page: Page) => Promise<unknown>;
}[] = [
  {
    nome: "API fora do ar",
    preparar: (page) => page.route(`${API_URL}/**`, (r) => r.abort("connectionrefused")),
    esperar: (page) => page.waitForEvent("requestfailed", (r) => r.url().includes("/l/")),
  },
  {
    nome: "API lenta (> 2 s)",
    preparar: (page) => page.route(`${API_URL}/v1/**`, atrasar(2_500)),
    // O loader desiste em 2 s (as duas buscas juntas, com um prazo só) e não espera mais nada.
    esperar: (page) => page.waitForEvent("requestfailed", (r) => r.url().includes("/produto")),
  },
  {
    nome: "API com erro 500",
    preparar: (page) =>
      page.route(`${API_URL}/v1/**`, (r) =>
        r.fulfill({ status: 500, contentType: "application/json", body: '{"erro":"interno"}' }),
      ),
    esperar: async (page) => {
      await page.waitForResponse((r) => r.url().includes("/visitante"));
      // Sem sinal do loader para "decidiu não mostrar": uma folga para ele tratar a resposta.
      await page.waitForTimeout(500);
    },
  },
];

for (const falha of falhas) {
  test(`Falha segura: ${falha.nome} → nada da tone aparece e a Loja segue funcionando`, async ({ page }, info) => {
    // O tema, o script e o carrinho conferidos aqui são os da Loja de mentira.
    test.skip(!LOJA_DE_MENTIRA, "só na Loja de mentira");
    const erros = errosDaLoja(page);
    await usarVisitante(page, visitanteNoGrupo("tone", info));
    await falha.preparar(page);
    const esperar = falha.esperar(page);
    await abrirPdp(page, MATTE);
    await esperar;

    await nadaDaTone(page);
    // Os espaços reservados pelo tema continuam do mesmo tamanho (sem deslocar a página).
    expect((await page.locator("[data-tone-botao]").boundingBox())?.height).toBe(48);
    expect((await page.locator("[data-tone-selo]").boundingBox())?.height).toBe(44);

    // O tema continua de pé: o script da Loja rodou e o "Adicionar à sacola" dela funciona.
    expect(await page.evaluate(() => window.__lojaOk)).toBe(true);
    await page.getByRole("button", { name: "Adicionar à sacola" }).click();
    await expect(page.getByRole("status")).toHaveText("Item adicionado à sacola.");
    expect((await carrinho(page)).items).toEqual([
      { id: Number(MATTE.tons[0]?.variante), quantity: 1, properties: {} },
    ]);
    expect(erros).toEqual([]);
  });
}
