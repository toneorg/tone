// Monta o `/l/{loja}.js` servido pela API: o bundle do loader dentro de uma função que declara a
// config da Loja. O bundle lê a variável livre `TONE_CONFIG` (ver `index.ts`), que o minificador
// não renomeia. Usado pela API e pela checagem de tamanho (`construir.mjs`), para os dois medirem o
// mesmo arquivo.
import type { ConfigDoLoader } from "@tone/contracts/loader";

/** JSON seguro dentro de JS: `<` escapado (nunca fecha um `<script>`), U+2028/U+2029 escapados. */
function jsonEmJs(valor: unknown): string {
  return JSON.stringify(valor)
    .replace(/</g, "\\u003c")
    .replace(/[\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`);
}

export function montarScript(bundle: string, config: ConfigDoLoader): string {
  return `/* tone · ${config.loja} */\n(function(){var TONE_CONFIG=${jsonEmJs(config)};\n${bundle}\n})();\n`;
}

/** Servido quando a Loja existe mas o loader está desligado (sem URL do Widget): não faz nada. */
export const SCRIPT_DESLIGADO = "/* tone: desligado */\n";
