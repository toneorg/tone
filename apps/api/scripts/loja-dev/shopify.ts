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

type UserErrors = { field?: string[] | null; message: string }[];

export function criarShopify(shop: string) {
  function executar<T>(query: string, variaveis: Record<string, unknown> | undefined, mutacao: boolean): T {
    const args = ["-y", CLI, "store", "execute", "-s", shop, "--json", "--query", query];
    if (variaveis) args.push("--variables", JSON.stringify(variaveis));
    if (mutacao) args.push("--allow-mutations");
    const r = spawnSync("npx", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (r.error) throw new Error(`npx ${CLI} não rodou: ${r.error.message}`);
    if (r.status !== 0) throw new Error(`Shopify CLI falhou:\n${r.stdout}\n${r.stderr}`);
    const { data } = lerSaidaDoCli(r.stdout) as { data: T | null };
    if (!data) throw new Error(`Shopify CLI sem dados:\n${r.stdout}`);
    return data;
  }

  return {
    consultar: <T>(query: string, variaveis?: Record<string, unknown>): T => executar<T>(query, variaveis, false),
    /** Mutation que devolve dados além das `userErrors` (quem chama confere os erros). */
    consultarMutacao: <T>(mutation: string, variaveis: Record<string, unknown>): T =>
      executar<T>(mutation, variaveis, true),
    /** Roda a mutation e falha com as `userErrors` de `data[campo]`, se houver. */
    mutar(mutation: string, variaveis: Record<string, unknown>, campo: string): void {
      const data = executar<Record<string, { userErrors?: UserErrors }>>(mutation, variaveis, true);
      const erros = data[campo]?.userErrors ?? [];
      if (erros.length > 0) {
        throw new Error(`${campo}: ${erros.map((e) => `${e.field?.join(".") ?? ""} ${e.message}`.trim()).join("; ")}`);
      }
    },
  };
}

export type Shopify = ReturnType<typeof criarShopify>;
