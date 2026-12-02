#!/usr/bin/env node
// Fills the tone's own GitHub Project (number in scripts/github/backlog/project.json, written by
// create-project.mjs) from scripts/github/backlog/:
// adds missing backlog issues, creates the "Área" field once, and sets Priority, Estimate, Size,
// Start date, Target date, Área and Status on every item. Idempotent; never downgrades a Status that
// someone already moved past Backlog/Ready.
//
// Needs the `project` scope once:  gh auth refresh -s project,read:project
//
//   node scripts/github/configure-project.mjs [--project N] [--dry-run]
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ghJson, loadBacklog, OWNER, REPO } from "./lib.mjs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const projectFile = join(dirname(fileURLToPath(import.meta.url)), "backlog", "project.json");
const PROJECT_NUMBER = Number(
  args[args.indexOf("--project") + 1] ||
    (existsSync(projectFile) ? JSON.parse(readFileSync(projectFile, "utf8")).number : 0),
);
if (!PROJECT_NUMBER) throw new Error("informe --project N ou rode create-project.mjs antes");
const log = (msg) => console.log(msg);

function graphql(query, variables = {}) {
  const cli = ["api", "graphql", "-f", `query=${query}`];
  for (const [k, v] of Object.entries(variables))
    cli.push("-F", `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`);
  const out = ghJson(cli);
  if (out.errors) throw new Error(JSON.stringify(out.errors, null, 2));
  return out.data;
}

// Mappings from backlog data to the template's fields.
const PRIORITY = { P0: "Urgent", P1: "High", P2: "Medium", P3: "Low" };
const sizeOf = (days) => (days <= 0.25 ? "XS" : days <= 0.5 ? "S" : days <= 1.5 ? "M" : days <= 3 ? "L" : "XL");
const days = (e) => Number.parseFloat(String(e).replace("d", "")) || 0;

const { labels, issues } = loadBacklog();
const byKey = new Map(issues.map((i) => [i.key, i]));

// 1. Project and fields
const FIELDS_QUERY = `query($login: String!, $number: Int!) { organization(login: $login) { projectV2(number: $number) { id title url fields(first: 50) { nodes { ... on ProjectV2FieldCommon { id name dataType } ... on ProjectV2SingleSelectField { options { id name } } } } } } }`;
let project = graphql(FIELDS_QUERY, { login: OWNER, number: PROJECT_NUMBER }).organization.projectV2;
if (!project) throw new Error(`projeto ${PROJECT_NUMBER} não encontrado em ${OWNER}`);
log(`project: ${project.title} ${project.url}`);

const areaOptions = labels
  .filter((l) => l.name.startsWith("area/"))
  .map((l, i) => ({
    name: l.name.slice(5),
    color: ["GRAY", "BLUE", "GREEN", "YELLOW", "ORANGE", "RED", "PINK", "PURPLE"][i % 8],
    description: l.description.slice(0, 100),
  }));
if (!project.fields.nodes.some((f) => f.name === "Área")) {
  log("create field Área");
  if (!dryRun) {
    const opts = areaOptions
      .map(
        (o) => `{ name: ${JSON.stringify(o.name)}, color: ${o.color}, description: ${JSON.stringify(o.description)} }`,
      )
      .join(", ");
    graphql(
      `mutation($projectId: ID!) { createProjectV2Field(input: { projectId: $projectId, dataType: SINGLE_SELECT, name: "Área", singleSelectOptions: [${opts}] }) { projectV2Field { ... on ProjectV2SingleSelectField { id } } } }`,
      { projectId: project.id },
    );
    project = graphql(FIELDS_QUERY, { login: OWNER, number: PROJECT_NUMBER }).organization.projectV2;
  }
}
const field = (name) => project.fields.nodes.find((f) => f.name === name);
const option = (name, value) => field(name)?.options?.find((o) => o.name === value)?.id;
for (const name of ["Status", "Priority", "Size", "Estimate", "Start date", "Target date"])
  if (!field(name)) log(`aviso: campo ${name} não existe no projeto; será ignorado`);

// 2. Items currently in the project (issue id -> item id, current status)
const existing = new Map();
let cursor = null;
do {
  const page = graphql(
    `query($id: ID!, $after: String) { node(id: $id) { ... on ProjectV2 { items(first: 100, after: $after) { nodes { id content { ... on Issue { id number } } status: fieldValueByName(name: "Status") { ... on ProjectV2ItemFieldSingleSelectValue { name } } } pageInfo { hasNextPage endCursor } } } } }`,
    cursor ? { id: project.id, after: cursor } : { id: project.id },
  ).node.items;
  for (const it of page.nodes)
    if (it.content?.id)
      existing.set(it.content.id, { itemId: it.id, number: it.content.number, status: it.status?.name ?? null });
  cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (cursor);
log(`items in project: ${existing.size}`);

// 3. Backlog issues on GitHub
const ghIssues = ghJson([
  "issue",
  "list",
  "--repo",
  REPO,
  "--state",
  "all",
  "--limit",
  "500",
  "--json",
  "id,number,body,state",
]);
const targets = [];
for (const gi of ghIssues) {
  const m = gi.body?.match(/<!-- backlog:([A-Z0-9-]+) -->/);
  if (!m || !byKey.has(m[1])) continue;
  targets.push({ key: m[1], issue: byKey.get(m[1]), contentId: gi.id, number: gi.number, state: gi.state });
}
log(`backlog issues on GitHub: ${targets.length}`);

// 4. Per item: add if missing, then one GraphQL document with all field updates (aliased mutations).
const setSingle = (alias, itemId, fieldName, value) => {
  const id = option(fieldName, value);
  const f = field(fieldName);
  return f && id
    ? `${alias}: updateProjectV2ItemFieldValue(input: { projectId: ${JSON.stringify(project.id)}, itemId: ${JSON.stringify(itemId)}, fieldId: ${JSON.stringify(f.id)}, value: { singleSelectOptionId: ${JSON.stringify(id)} } }) { projectV2Item { id } }`
    : null;
};
const setNumber = (alias, itemId, fieldName, n) => {
  const f = field(fieldName);
  return f
    ? `${alias}: updateProjectV2ItemFieldValue(input: { projectId: ${JSON.stringify(project.id)}, itemId: ${JSON.stringify(itemId)}, fieldId: ${JSON.stringify(f.id)}, value: { number: ${n} } }) { projectV2Item { id } }`
    : null;
};
const setDate = (alias, itemId, fieldName, d) => {
  const f = field(fieldName);
  return f && d
    ? `${alias}: updateProjectV2ItemFieldValue(input: { projectId: ${JSON.stringify(project.id)}, itemId: ${JSON.stringify(itemId)}, fieldId: ${JSON.stringify(f.id)}, value: { date: ${JSON.stringify(d)} } }) { projectV2Item { id } }`
    : null;
};

let updated = 0;
const skippedFields = new Set();
for (const t of targets) {
  let entry = existing.get(t.contentId);
  if (!entry) {
    log(`add #${t.number} ${t.key}`);
    if (dryRun) continue;
    const itemId = graphql(
      `mutation($projectId: ID!, $contentId: ID!) { addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) { item { id } } }`,
      { projectId: project.id, contentId: t.contentId },
    ).addProjectV2ItemById.item.id;
    entry = { itemId, number: t.number, status: null };
    existing.set(t.contentId, entry);
  }
  const i = t.issue;
  const prio = i.labels.find((l) => l.startsWith("prio/"))?.slice(5);
  const area = i.labels.find((l) => l.startsWith("area/"))?.slice(5);
  const est = days(i.estimate);
  // O template Team planning vem com Todo, In Progress e Done; se o board tiver Ready e Backlog (como o do app), usa-os.
  const readyName = option("Status", "Ready") ? "Ready" : "Todo";
  const backlogName = option("Status", "Backlog") ? "Backlog" : "Todo";
  const wantStatus =
    t.state === "CLOSED" ? "Done" : i.milestone === "M0" || i.milestone === "M1" ? readyName : backlogName;
  const statusTouchable =
    entry.status === null ||
    entry.status === "Backlog" ||
    entry.status === "Ready" ||
    entry.status === "Todo" ||
    wantStatus === "Done";
  const parts = [
    prio && setSingle("prio", entry.itemId, "Priority", PRIORITY[prio]),
    est > 0 && setNumber("est", entry.itemId, "Estimate", est),
    est > 0 && setSingle("size", entry.itemId, "Size", sizeOf(est)),
    setDate("start", entry.itemId, "Start date", i.start),
    setDate("end", entry.itemId, "Target date", i.end),
    area && setSingle("area", entry.itemId, "Área", area),
    statusTouchable && entry.status !== wantStatus && setSingle("status", entry.itemId, "Status", wantStatus),
  ].filter(Boolean);
  if (parts.length === 0) continue;
  log(`set #${t.number} ${t.key}: ${parts.map((p) => p.split(":")[0]).join(", ")}`);
  if (dryRun) continue;
  try {
    graphql(`mutation { ${parts.join("\n")} }`);
    updated++;
  } catch (e) {
    // Issue fields (Priority, Start date, Target date) may reject project-level updates; retry without them and report.
    const msg = String(e.message);
    const rest = parts.filter((p) => !/^(prio|start|end):/.test(p));
    if (rest.length) graphql(`mutation { ${rest.join("\n")} }`);
    for (const p of parts.filter((p) => /^(prio|start|end):/.test(p))) skippedFields.add(p.split(":")[0]);
    log(`  campos de issue recusados em #${t.number} (${msg.slice(0, 120)}...)`);
  }
}
log(`done: ${updated} items updated on ${project.url}`);
if (skippedFields.size)
  log(
    `campos de issue não aceitos pela API do projeto: ${[...skippedFields].join(", ")}. Preencher pela interface ou pela API de issue fields.`,
  );
