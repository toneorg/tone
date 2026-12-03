// Admin GraphQL da loja de desenvolvimento pelo Shopify CLI (`shopify store execute`), com a
// autorização que o dono da loja já deu na máquina (`shopify store auth`). Nenhum token passa por aqui.
import { spawnSync } from "node:child_process";

const CLI = process.env.SHOPIFY_CLI ?? "@shopify/cli@5.2.0";

/** Tira as linhas de progresso que o CLI mistura no stdout e lê o JSON do resultado. */
export function lerSaidaDoCli(saida: string): unknown {
  const json = saida
    .split(/\r?\n/)
    .filter((l) => !l.startsWith('{"type":"progress"'))
    .join("\n")
    .trim();
  return JSON.parse(json);
}

export function criarShopify(shop: string) {
  return function executar<T>(query: string, variaveis?: Record<string, unknown>, mutacao = false): T {
    const args = ["-y", CLI, "store", "execute", "-s", shop, "--json", "--query", query];
    if (variaveis) args.push("--variables", JSON.stringify(variaveis));
    if (mutacao) args.push("--allow-mutations");
    const r = spawnSync("npx", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.error) throw new Error(`npx ${CLI} não rodou: ${r.error.message}`);
    if (r.status !== 0) throw new Error(`Shopify CLI falhou:\n${r.stdout}\n${r.stderr}`);
    const { data } = lerSaidaDoCli(r.stdout) as { data: T | null };
    if (!data) throw new Error(`Shopify CLI sem dados:\n${r.stdout}`);
    return data;
  };
}

export type Shopify = ReturnType<typeof criarShopify>;

/** Falha com as `userErrors` da mutation, se houver. */
export function semErros(onde: string, erros: { field?: string[] | null; message: string }[] | undefined) {
  if (erros && erros.length > 0) {
    throw new Error(`${onde}: ${erros.map((e) => `${e.field?.join(".") ?? ""} ${e.message}`.trim()).join("; ")}`);
  }
}
