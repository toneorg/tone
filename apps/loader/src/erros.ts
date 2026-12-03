// Erros do loader para o Sentry (issue #19), sem o SDK: o relator de `@tone/contracts/erros` com a
// config embutida em `/l/{loja}.js`. Sem `erros` na config, não faz nada. Só os erros que o próprio
// loader pega (nunca `window.onerror`, que é da Loja).
import { criarRelator, type Relator } from "@tone/contracts/erros";
import type { ConfigDoLoader } from "@tone/contracts/loader";

let relator: Relator = () => {};

/** Liga o relator. `script` é a URL deste script, para guardar só os quadros da tone na pilha. */
export function ligarErros(config: ConfigDoLoader, script: string | undefined): void {
  try {
    const proprias = [new URL(config.api).origin];
    if (script) proprias.push(new URL(script).origin);
    relator = criarRelator(config.erros, { origem: "loader", loja: config.loja, proprias });
  } catch {
    // sem relator
  }
}

export function relatarErro(erro: unknown, onde: string): void {
  relator(erro, onde);
}

/** Envolve uma entrada do loader: um erro da tone é relatado e nunca chega à página da Loja. */
export const protegido =
  <A extends unknown[], R>(fn: (...args: A) => R, senao?: R) =>
  (...args: A): R | undefined => {
    try {
      return fn(...args);
    } catch (e) {
      relatarErro(e, "protegido");
      return senao;
    }
  };
