// Entrada do bundle servido em `/l/{loja}.js`. A API embrulha este código numa função que declara
// `TONE_CONFIG` com a config da Loja (`servir.ts`). Instalação: `<script async src=".../l/{loja}.js">`.
// Pedido antes do script carregar: `window.tone = window.tone || {q: []}; tone.q.push(["ordered", {...}])`.
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { iniciar } from "./iniciar.ts";

declare const TONE_CONFIG: ConfigDoLoader | undefined;

try {
  if (typeof TONE_CONFIG === "object" && TONE_CONFIG) iniciar(TONE_CONFIG).catch(() => {});
} catch {
  // nunca quebra a Loja
}
