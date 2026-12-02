// O `test` da suíte: liga a rede (suite/rede.ts) em todo contexto, dá ao worker uma conexão com o
// banco descartável e reúne o que os fluxos usam (Visitante com grupo conhecido, PDP, Botão, Selo,
// Widget e carrinho).
import { test as base, type Page, type TestInfo } from "@playwright/test";
import type { Grupo } from "@tone/engine";
import { sortearGrupo } from "@tone/engine/sorteio";
import postgres, { type Sql } from "postgres";
import { LOJA_URL, VAR_URL_BANCO } from "./ambiente.ts";
import { ligarRede } from "./rede.ts";
import { LOJA, type Produto } from "./semente.ts";

export { expect } from "@playwright/test";

export const test = base.extend<{ rede: undefined }, { banco: Sql }>({
  rede: [
    async ({ context, browserName }, use) => {
      // O Playwright não intercepta `sendBeacon` no WebKit: sem isto, os eventos não chegariam à API.
      // O loader cai no fallback dele (`fetch` com `keepalive`), o mesmo de navegador sem beacon.
      if (browserName === "webkit")
        await context.addInitScript(() => Object.defineProperty(navigator, "sendBeacon", { value: undefined }));
      await ligarRede(context);
      await use(undefined);
    },
    { auto: true },
  ],
  banco: [
    // biome-ignore lint/correctness/noEmptyPattern: o Playwright exige a desestruturação.
    async ({}, use) => {
      const url = process.env[VAR_URL_BANCO];
      if (!url) throw new Error(`${VAR_URL_BANCO} ausente: o globalSetup (suite/preparar.ts) não rodou`);
      const sql = postgres(url, { max: 2, onnotice: () => {} });
      await use(sql);
      await sql.end();
    },
    { scope: "worker" },
  ],
});

/**
 * Um id de Visitante novo (por projeto, teste e repetição) cujo sorteio, com o `controle_pct` da
 * Loja, cai em `grupo`. O mesmo sorteio roda no loader e na API (`@tone/engine/sorteio`). O fim do
 * `testId` é o que distingue os testes (o começo é o do arquivo).
 */
export function visitanteNoGrupo(grupo: Grupo, info: TestInfo): string {
  const base = `e2e-${info.project.name}-${info.testId.slice(-12)}-${info.repeatEachIndex}-${info.retry}`.replace(
    /[^A-Za-z0-9_-]/g,
    "-",
  );
  for (let n = 0; ; n++) {
    const id = `${base}-${n}`;
    if (sortearGrupo(id, LOJA.id, LOJA.controlePct) === grupo) return id;
  }
}

/** Guarda o id de Visitante no `localStorage` da Loja antes de qualquer script dela rodar. */
export async function usarVisitante(page: Page, visitante: string): Promise<void> {
  await page.addInitScript(
    ([origem, id]) => {
      if (location.origin === origem) localStorage.setItem("tone_vid", id);
    },
    [new URL(LOJA_URL).origin, visitante] as const,
  );
}

export const abrirPdp = (page: Page, p: Produto) => page.goto(`${LOJA_URL}/products/${p.handle}`);

export const botao = (page: Page) => page.locator("[data-tone-host]").getByRole("button", { name: /Descubra seu tom/ });
export const selo = (page: Page) => page.locator("[data-tone-selo-host]").getByRole("button");
export const widget = (page: Page) => page.frameLocator("[data-tone-widget] iframe");

export type CarrinhoShopify = {
  items: { id: number; quantity: number; properties: Record<string, string> }[];
  attributes: Record<string, string>;
};

/** O carrinho como o tema o lê (`GET /cart.js`): vale na Loja de mentira e numa Shopify de verdade. */
export const carrinho = (page: Page): Promise<CarrinhoShopify> =>
  page.evaluate(async () => (await fetch(`${window.Shopify?.routes?.root ?? "/"}cart.js`)).json());

declare global {
  interface Window {
    Shopify?: { routes?: { root?: string } };
    __lojaOk?: boolean;
  }
}
