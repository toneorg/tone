import { defineConfig, devices } from "@playwright/test";

// Ponta a ponta com a pilha de verdade (issue #20): API buildada contra um Postgres descartável,
// loader de `/l/{loja}.js`, Widget de `/w/` e a Loja Shopify de mentira em outra origem
// (suite/ambiente.ts explica os endereços). A 360 px em Chromium (Android) e WebKit (iPhone).
const viewport360 = { width: 360, height: 740 };

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  globalSetup: "./suite/preparar.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  timeout: 30_000,
  use: {
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "android-360", use: { ...devices["Pixel 7"], viewport: viewport360 } },
    { name: "iphone-360", use: { ...devices["iPhone 13"], viewport: viewport360 } },
  ],
});
