// Entrada do bundle servido em `/l/{loja}.js`. A API embrulha este código numa função que declara
// `TONE_CONFIG` com a config da Loja (`servir.ts`). Instalação: `<script async src=".../l/{loja}.js">`.
// Pedido antes do script carregar: `window.tone = window.tone || {q: []}; tone.q.push(["ordered", {...}])`.
import type { ConfigDoLoader } from "@tone/contracts/loader";
import { ligarErros, relatarErro } from "./erros.ts";
import { iniciar } from "./iniciar.ts";

declare const TONE_CONFIG: ConfigDoLoader | undefined;

try {
  if (typeof TONE_CONFIG === "object" && TONE_CONFIG) {
    ligarErros(TONE_CONFIG, (document.currentScript as HTMLScriptElement | null)?.src);
    iniciar(TONE_CONFIG).catch((e) => relatarErro(e, "iniciar"));
  }
} catch (e) {
  relatarErro(e, "iniciar"); // nunca quebra a Loja
}
