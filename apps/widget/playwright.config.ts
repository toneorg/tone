import { defineConfig, devices } from "@playwright/test";

// Fluxo do Widget dentro de uma página de Loja de mentira (e2e/loja.ts), com a API simulada.
// 360 px em Chromium (Android) e WebKit (iPhone), mais o modal no desktop. Aparelho de verdade
// (Safari iOS, Chrome Android) fica para a loja de desenvolvimento (#20).
const PORTA = 4174;
const viewport360 = { width: 360, height: 740 };
// A Loja de mentira é servida pelo próprio Playwright (sem endereço de rede), e o Chromium trataria o
// iframe em localhost como acesso à rede local. Na vida real Loja e CDN são públicas.
const chromium = { launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks"] } };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  // Sem animação de entrada: as medidas e o axe olham a janela parada.
  use: {
    baseURL: `http://localhost:${PORTA}`,
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "android-360", use: { ...devices["Pixel 7"], viewport: viewport360, ...chromium } },
    { name: "iphone-360", use: { ...devices["iPhone 13"], viewport: viewport360 } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], ...chromium } },
  ],
  webServer: {
    command: `vite build && vite preview --port ${PORTA} --strictPort`,
    env: { VITE_TONE_API: "http://api.tone.test" },
    port: PORTA,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
