#!/usr/bin/env node
// Renders docs/plano/backlog.md from scripts/github/backlog/ so the plan and the issues never diverge.
// Issue numbers come from GitHub when `gh` is authenticated; otherwise the table shows the key only.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ghJson, loadBacklog, REPO } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "..", "docs", "backlog.md");

const { milestones, issues } = loadBacklog();
const numberByKey = new Map();
try {
  for (const i of ghJson([
    "issue",
    "list",
    "--repo",
    REPO,
    "--state",
    "all",
    "--limit",
    "500",
    "--json",
    "number,body",
  ]) ?? []) {
    const m = i.body?.match(/<!-- backlog:([A-Z0-9-]+) -->/);
    if (m) numberByKey.set(m[1], i.number);
  }
} catch {
  // offline: keys only
}

const days = (e) => Number.parseFloat(String(e).replace("d", "")) || 0;
const ref = (key) =>
  numberByKey.has(key) ? `[#${numberByKey.get(key)}](https://github.com/${REPO}/issues/${numberByKey.get(key)})` : key;
const owner = (i) =>
  i.labels.includes("dono/gabriel") ? "Gabriel" : i.labels.includes("dono/socia") ? "sócia" : "agente";

const lines = [];
lines.push("# Backlog por marco", "");
lines.push(
  "Gerado por `node scripts/github/render-backlog.mjs` a partir de `scripts/github/backlog/`. Não edite à mão.",
  "",
);
lines.push("| Marco | Até | Issues | Dias estimados | Gabriel ou sócia |", "|---|---|---|---|---|");
for (const m of milestones) {
  const list = issues.filter((i) => i.milestone === m.key);
  const total = list.reduce((s, i) => s + days(i.estimate), 0);
  const human = list.filter((i) => owner(i) !== "agente").length;
  lines.push(`| ${m.title} | ${m.due_on} | ${list.length} | ${total.toFixed(1)} | ${human} |`);
}
lines.push("");
for (const m of milestones) {
  lines.push(`## ${m.title}`, "", `Até ${m.due_on}. ${m.description}`, "");
  lines.push(
    "| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |",
    "|---|---|---|---|---|---|---|---|",
  );
  for (const i of issues.filter((x) => x.milestone === m.key)) {
    const area = i.labels
      .filter((l) => l.startsWith("area/"))
      .map((l) => l.slice(5))
      .join(", ");
    const prio = i.labels.find((l) => l.startsWith("prio/"))?.slice(5) ?? "";
    const deps = i.deps.length ? i.deps.map(ref).join(", ") : "—";
    lines.push(
      `| ${i.key} | ${numberByKey.has(i.key) ? ref(i.key) : "—"} | ${i.title.replace(/\|/g, "\\|")} | ${area} | ${prio} | ${owner(i)} | ${deps} | ${i.estimate || "—"} |`,
    );
  }
  lines.push("");
}
writeFileSync(out, `${lines.join("\n")}\n`);
console.log(`wrote ${out} (${issues.length} issues, ${numberByKey.size} with numbers)`);
