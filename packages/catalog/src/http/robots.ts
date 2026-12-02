// Leitura de robots.txt. Origem: toneorg/extension@3169641:apps/server/src/catalog/polite.ts.

export interface RegraRobots {
  permite: boolean;
  padrao: RegExp;
  tamanho: number;
}

/** O grupo `User-agent: *` de um robots.txt, como regras allow/disallow com `*` e `$`. */
export function regrasRobots(texto: string): RegraRobots[] {
  const regras: RegraRobots[] = [];
  let vale = false;
  let emAgentes = false;
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.replace(/#.*/, "").trim();
    const [chave = "", ...resto] = linha.split(":");
    const valor = resto.join(":").trim();
    const campo = chave.trim().toLowerCase();
    if (campo === "user-agent") {
      if (!emAgentes) vale = false;
      emAgentes = true;
      if (valor === "*") vale = true;
      continue;
    }
    emAgentes = false;
    if (!vale || (campo !== "allow" && campo !== "disallow") || !valor) continue;
    const fonte = valor
      .split("*")
      .map((parte) => parte.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")
      .replace(/\\\$$/, "$");
    regras.push({ permite: campo === "allow", padrao: new RegExp(`^${fonte}`), tamanho: valor.length });
  }
  return regras;
}

/** A regra mais longa que casa vence; allow vence empate; sem regra, permitido. */
export function robotsPermite(regras: RegraRobots[], caminhoEBusca: string): boolean {
  let melhor: RegraRobots | undefined;
  for (const regra of regras) {
    if (!regra.padrao.test(caminhoEBusca)) continue;
    if (!melhor || regra.tamanho > melhor.tamanho || (regra.tamanho === melhor.tamanho && regra.permite)) {
      melhor = regra;
    }
  }
  return melhor?.permite ?? true;
}
