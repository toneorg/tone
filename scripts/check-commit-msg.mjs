#!/usr/bin/env node
// Checks the first line of a commit message against Conventional Commits, the same rule as
// toneorg/app. Run by the commit-msg hook in lefthook.yml. A plain regex on purpose: no dependency.
//
//   node scripts/check-commit-msg.mjs <file with the message>
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const TYPES = ["feat", "fix", "docs", "chore", "refactor", "test", "perf", "ci", "build", "style", "revert"];
export const MAX_HEADER_LENGTH = 100;

const HEADER = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9][a-z0-9-]*\\))?!?: \\S`);
// What git writes by itself (merge, revert) and the autosquash markers a rebase rewrites before merge.
const GENERATED = /^(Merge |Revert "|Reapply "|fixup! |squash! |amend! )/;

/** The header: the first line that is neither blank nor a git comment. */
export function headerOf(message) {
  return message.split(/\r?\n/).find((line) => line.trim() !== "" && !line.startsWith("#")) ?? "";
}

/** Null when the message is acceptable; otherwise what is wrong with it, in PT-BR. */
export function commitMessageProblem(message) {
  const header = headerOf(message);
  if (header === "") return "a mensagem está vazia";
  if (GENERATED.test(header)) return null;
  if (!HEADER.test(header)) return `"${header}" não segue o padrão tipo(escopo): resumo`;
  if (header.length > MAX_HEADER_LENGTH) {
    return `a primeira linha tem ${header.length} caracteres; o limite é ${MAX_HEADER_LENGTH}`;
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file) {
    console.error("uso: node scripts/check-commit-msg.mjs <arquivo da mensagem>");
    process.exit(2);
  }
  const problem = commitMessageProblem(readFileSync(file, "utf8"));
  if (problem) {
    console.error(`Mensagem de commit recusada: ${problem}.`);
    console.error(
      `Use tipo(escopo): resumo, com tipo em ${TYPES.join(", ")}. Exemplo: feat(loader): botão junto ao seletor`,
    );
    process.exit(1);
  }
}
