// Endereços da suíte. A Loja e a API ficam em origens HTTPS próprias, como na vida real: a guarda da
// API só aceita `https://{host de lojas.dominios}` na porta padrão, e o `frame-ancestors` do Widget
// também. Nada disso existe na máquina: o Playwright faz o papel de DNS + TLS (suite/rede.ts) e
// entrega cada requisição ao destino local.
//
//   E2E_LOJA_URL   base da Loja. Padrão: a Loja de mentira (suite/loja.ts), servida pelo próprio
//                  Playwright. Com outro endereço (a loja de desenvolvimento da Shopify), a Loja vem
//                  da rede de verdade; o tema dela precisa carregar `{API}/l/{LOJA_SLUG}.js`.
//   E2E_API_URL    origem pública da API, embutida no loader e no Widget. Padrão `https://api.tone.test`,
//                  sempre encaminhada para a API local que a suíte sobe.
//   E2E_PORTA_API  porta da API local (padrão 4310).
//   URL_BANCO_TESTES  Postgres onde a suíte cria o banco descartável (padrão: `pnpm db:start`).

import postgres from "postgres";

export const LOJA_URL = (process.env.E2E_LOJA_URL ?? "https://loja.tone.test").replace(/\/+$/, "");
export const API_URL = (process.env.E2E_API_URL ?? "https://api.tone.test").replace(/\/+$/, "");
export const PORTA_API = Number(process.env.E2E_PORTA_API ?? 4310);
export const API_LOCAL = `http://127.0.0.1:${PORTA_API}`;
export const URL_SERVIDOR_BANCO =
  process.env.URL_BANCO_TESTES ?? "postgresql://postgres:postgres@127.0.0.1:54432/postgres";

/** A Loja de mentira só entra quando a suíte não aponta para uma Loja de verdade. */
export const LOJA_DE_MENTIRA = !process.env.E2E_LOJA_URL;

/** Banco descartável desta execução: o globalSetup grava aqui, os workers herdam o ambiente. */
export const VAR_URL_BANCO = "E2E_URL_BANCO";

/** Conexão com o Postgres da suíte, sem os avisos (`notice`) das migrations. */
export const conectar = (url: string, max = 1) => postgres(url, { max, onnotice: () => {} });
