import AxeBuilder from "@axe-core/playwright";
import { expect, type FrameLocator, type Page, test } from "@playwright/test";
import { ANCORAS, abrirLoja, mensagens, POR_ANCORA, POR_QUIZ, SEM_TOM, simularApi, TOM_220, TOM_230 } from "./loja.ts";

/** axe (WCAG 2.0/2.1/2.2 A e AA) sobre o documento do Widget, dentro do iframe. */
async function semViolacoes(page: Page) {
  const r = await new AxeBuilder({ page })
    .include("#tone")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

/**
 * O título da tela nova é o elemento ativo do Widget (o leitor de tela anuncia o passo). Olha o
 * `activeElement` e não `toBeFocused`: o WebKit não dá foco de janela a iframe sem gesto.
 */
async function tituloComFoco(widget: FrameLocator, titulo: string) {
  await expect(widget.getByRole("heading", { name: titulo })).toBeVisible();
  await expect
    .poll(() => widget.locator("body").evaluate(() => document.activeElement?.textContent ?? ""))
    .toBe(titulo);
}

/** Todo alvo de toque visível tem pelo menos 44 × 44 px (WCAG 2.5.5, RNF-12). */
async function alvosGrandes(widget: FrameLocator) {
  const pequenos = await widget.locator("body").evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, a[href], input:not([type=radio]):not([type=checkbox]), label")]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ el, r }) => `${el.tagName} "${el.textContent?.trim()}" ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(pequenos).toEqual([]);
}

/**
 * Nenhuma tela mostra escala ou cor de pele: tirando a cor da Loja e cinzas, as únicas cores pintadas
 * são swatches de Tons que a API mandou (a cor do produto).
 */
async function soCoresDeProduto(widget: FrameLocator) {
  const permitidas = [
    ...ANCORAS.linhas.flatMap((l) => l.tons),
    TOM_230,
    TOM_220,
    ...(POR_ANCORA.resultado.tipo === "tom" ? POR_ANCORA.resultado.alternativas.map((a) => a.tom) : []),
  ].map((t) => t.hex);
  const estranhas = await widget.locator("body").evaluate((_b, hexes: (string | null)[]) => {
    const rgb = (h: string) => {
      const n = Number.parseInt(h.slice(1), 16);
      return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
    };
    const ok = new Set(hexes.filter((h): h is string => Boolean(h)).map(rgb));
    ok.add("rgb(122, 31, 61)"); // cor da Loja no tema
    const saida: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      const c = getComputedStyle(el).backgroundColor;
      const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/);
      if (!m || m[4] === "0") continue;
      const [r, g, b] = [m[1], m[2], m[3]].map(Number) as [number, number, number];
      const cinza = Math.max(r, g, b) - Math.min(r, g, b) <= 6;
      if (cinza || ok.has(`rgb(${r}, ${g}, ${b})`)) continue;
      if (c === "rgb(179, 38, 30)") continue; // botão de apagar (perigo)
      saida.push(`${el.className}: ${c}`);
    }
    return saida;
  }, permitidas);
  expect(estranhas).toEqual([]);
  await expect(widget.locator("body")).not.toContainText(/tom de pele|cor da (sua )?pele|escala/i);
}

test("Âncora → resultado com porquê, Confiança e alternativas → carrinho", async ({ page, baseURL, browserName }) => {
  const chamadas = await simularApi(page);
  const w = await abrirLoja(page, baseURL as string);

  // No WebKit automatizado o iframe só ganha foco depois de um gesto; da segunda tela em diante vale.
  if (browserName !== "webkit") await tituloComFoco(w, "Descubra seu tom nesta base");
  else await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toBeVisible();
  await expect(w.getByRole("dialog")).toBeVisible();
  await expect(w.getByText("por tone")).toBeVisible();
  await semViolacoes(page);
  await alvosGrandes(w);

  await w.getByRole("checkbox", { name: /guardar minhas respostas/ }).check();
  await w.getByRole("button", { name: /^Já uso uma base/ }).click();
  await tituloComFoco(w, "Qual base você já usa?");
  await w.getByLabel("Marca ou nome da base").fill("fit");
  await expect(w.getByRole("status").filter({ hasText: "1 base encontrada." })).toBeVisible();
  await w.getByRole("button", { name: /Fit Me Matte/ }).click();
  await tituloComFoco(w, "Qual é o seu tom na Fit Me Matte?");
  await semViolacoes(page);
  await alvosGrandes(w);
  await soCoresDeProduto(w);

  await w.getByRole("radio", { name: "220 Natural Beige" }).check();
  await w.getByRole("button", { name: "Ver meu tom" }).click();

  await tituloComFoco(w, "Seu tom na Base Teste");
  await expect(w.locator(".tom-grande")).toHaveText("230");
  await expect(w.locator(".tom-nome-grande")).toHaveText("Bege médio");
  await expect(w.getByText("Confiança alta")).toBeVisible();
  await expect(w.getByText("Baseado na sua Fit Me 220")).toBeVisible();
  await expect(w.getByText("Também pode servir")).toBeVisible();
  await expect(w.getByText("Se você prefere mais claro.")).toBeVisible();
  await expect(w.getByText("Sem estoque nesta loja")).toBeVisible();
  await semViolacoes(page);
  await alvosGrandes(w);
  await soCoresDeProduto(w);

  const rec = chamadas.find((c) => c.caminho === "/recomendacoes");
  expect(rec?.corpo).toMatchObject({
    visitante: "visitante_e2e_1",
    consentimento: true,
    entrada: { tipo: "ancora", tom: ANCORAS.linhas[0]?.tons[1]?.id },
  });

  await w.getByRole("button", { name: /^Adicionar ao carrinho ?: tom 230 Bege médio$/ }).click();
  await expect(w.getByRole("status").filter({ hasText: "230 Bege médio adicionado ao carrinho" })).toBeVisible();
  await expect(w.getByRole("button", { name: "Ir para o carrinho" })).toBeVisible();
  const ms = await mensagens(page);
  expect(ms.map((m) => m.tipo)).toEqual(["pronto", "recomendacao", "carrinho"]);
  expect(ms[1]).toMatchObject({ recomendacao: POR_ANCORA.id, tom: TOM_230.id });
  expect(ms[2]).toMatchObject({ variante: "var-230", recomendacao: POR_ANCORA.id, quantidade: 1 });
  // `widget_aberto` e `carrinho` são eventos do loader; o Widget não manda eventos.
  expect(chamadas.filter((c) => c.caminho === "/eventos")).toEqual([]);
});

test("Quiz sem consentimento → dois tons com Confiança baixa", async ({ page, baseURL }) => {
  const chamadas = await simularApi(page, { recomendacao: POR_QUIZ });
  const w = await abrirLoja(page, baseURL as string);

  await w.getByRole("button", { name: /^Responder 5 perguntas/ }).click();
  await expect(w.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Pergunta 1 de 5");
  await semViolacoes(page);
  await alvosGrandes(w);
  await soCoresDeProduto(w);
  await w.getByRole("button", { name: "Bronzeio fácil" }).click();
  await w.getByRole("button", { name: "Dourado" }).click();
  // Voltar mostra a resposta dada.
  await w.getByRole("button", { name: "Voltar" }).click();
  await expect(w.getByRole("button", { name: "Dourado" })).toHaveAttribute("aria-pressed", "true");
  await w.getByRole("button", { name: "Dourado" }).click();
  await w.getByRole("button", { name: "Não sei" }).click();
  await w.getByRole("button", { name: /Mista/ }).click();
  await w.getByRole("button", { name: /^Leve/ }).click();

  await expect(w.getByRole("heading", { name: "Seus dois tons mais prováveis na Base Teste" })).toBeVisible();
  await expect(w.getByText("Confiança baixa")).toBeVisible();
  await expect(w.getByText("Mais provável")).toBeVisible();
  await semViolacoes(page);
  await alvosGrandes(w);
  await soCoresDeProduto(w);

  expect(chamadas.find((c) => c.caminho === "/recomendacoes")?.corpo).toMatchObject({
    consentimento: false,
    entrada: {
      tipo: "quiz",
      respostas: { sol: "bronzeia", joias: "douradas", basesFicam: "nao_sei", tipoDePele: "mista", cobertura: "leve" },
    },
  });

  await w.getByRole("button", { name: "Começar de novo" }).click();
  await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toBeVisible();
  // O consentimento continua desmarcado (RF-201): abrir pelo Selo não decide por ela.
  await expect(w.getByRole("checkbox", { name: /guardar minhas respostas/ })).not.toBeChecked();
});

test("Sem tom diz que a base não tem tom e sugere outra Linha", async ({ page, baseURL }) => {
  await simularApi(page, { recomendacao: SEM_TOM });
  const w = await abrirLoja(page, baseURL as string);
  await w.getByRole("button", { name: /^Já uso uma base/ }).click();
  await w.getByLabel("Marca ou nome da base").fill("maybelline");
  await w.getByRole("button", { name: /Fit Me Matte/ }).click();
  await w.getByRole("radio", { name: "120 Classic Ivory" }).check();
  await w.getByRole("button", { name: "Ver meu tom" }).click();
  await expect(w.getByRole("heading", { name: "Esta base não tem um tom para você" })).toBeVisible();
  await expect(w.locator(".sugestao")).toContainText("Cover Up");
  await expect(w.getByRole("button", { name: /Adicionar ao carrinho/ })).toHaveCount(0);
  await expect(w.getByRole("button", { name: "Ver a Cover Up" })).toBeVisible();
  await semViolacoes(page);
  expect((await mensagens(page)).find((m) => m.tipo === "recomendacao")).toMatchObject({ recomendacao: SEM_TOM.id });
});

test("Selo abre no resultado pelo Perfil; apagar meus dados avisa o loader", async ({ page, baseURL }) => {
  const chamadas = await simularApi(page);
  const w = await abrirLoja(page, baseURL as string, "resultado");
  await expect(w.getByRole("heading", { name: "Seu tom na Base Teste" })).toBeVisible();
  expect(chamadas.find((c) => c.caminho === "/recomendacoes")?.corpo).toMatchObject({ entrada: { tipo: "perfil" } });

  await w.getByRole("button", { name: "Apagar meus dados" }).click();
  await expect(w.getByText("Apagar suas respostas")).toBeVisible();
  await expect
    .poll(() => w.locator("body").evaluate(() => document.activeElement?.getAttribute("aria-describedby")))
    .toBe("tone-confirmar");
  await w.getByRole("button", { name: "Apagar meus dados" }).click();
  await expect(w.getByRole("heading", { name: "Seus dados foram apagados" })).toBeVisible();
  expect(chamadas.some((c) => c.metodo === "DELETE" && c.caminho === "/perfil?visitante=visitante_e2e_1")).toBe(true);
  expect((await mensagens(page)).map((m) => m.tipo)).toContain("perfil_apagado");
  await semViolacoes(page);
});

test("sem Perfil salvo, o Selo cai no início", async ({ page, baseURL }) => {
  await simularApi(page, { recomendacao: () => null });
  const w = await abrirLoja(page, baseURL as string, "resultado");
  await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toBeVisible();
  // O consentimento continua desmarcado (RF-201): abrir pelo Selo não decide por ela.
  await expect(w.getByRole("checkbox", { name: /guardar minhas respostas/ })).not.toBeChecked();
});

test("teclado: Tab fica na janela e Esc fecha", async ({ page, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "teclado físico só no desktop");
  await simularApi(page);
  const w = await abrirLoja(page, baseURL as string);
  await expect(w.getByRole("heading", { name: "Descubra seu tom nesta base" })).toBeFocused();
  const visitados = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    visitados.add(
      await w
        .locator(":focus")
        .evaluate(
          (el) =>
            el.querySelector("strong")?.textContent?.trim() ||
            el.textContent?.trim() ||
            el.getAttribute("aria-label") ||
            el.tagName,
        ),
    );
  }
  expect([...visitados].sort()).toEqual(
    [
      "Já uso uma base e gosto dela",
      "Fechar",
      "INPUT",
      "Responder 5 perguntas",
      "Política de privacidade (abre em nova aba)",
    ].sort(),
  );
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await mensagens(page)).map((m) => m.tipo)).toContain("fechar");
  await expect(page.locator("#tone")).toHaveCount(0);
});

test("modal central no desktop, gaveta embaixo no celular", async ({ page, baseURL }, info) => {
  await simularApi(page);
  const w = await abrirLoja(page, baseURL as string);
  const caixa = await w.getByRole("dialog").boundingBox();
  const tela = page.viewportSize();
  if (!caixa || !tela) throw new Error("sem caixa");
  if (info.project.name === "desktop") {
    expect(Math.abs(caixa.x + caixa.width / 2 - tela.width / 2)).toBeLessThan(2);
    expect(caixa.width).toBeLessThanOrEqual(440);
  } else {
    expect(caixa.width).toBe(tela.width);
    expect(Math.round(caixa.y + caixa.height)).toBe(tela.height);
  }
});
