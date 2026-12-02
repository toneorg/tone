#!/usr/bin/env node
// Creates the "tone" project once, copying fields and views from the app board (projects/1) so the
// two boards look the same. The tone keeps its own project, milestones and views; none of its issues
// goes to the app board (Gabriel, 09/10). Needs the `project` scope: gh auth refresh -s project,read:project
//
//   node scripts/github/create-project.mjs [--from 1] [--title tone]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ghJson, OWNER } from "./lib.mjs";

const args = process.argv.slice(2);
const from = Number(args[args.indexOf("--from") + 1] || 1);
const title = args.includes("--title") ? args[args.indexOf("--title") + 1] : "tone";
const projectFile = join(dirname(fileURLToPath(import.meta.url)), "backlog", "project.json");

function graphql(query, variables = {}) {
  const cli = ["api", "graphql", "-f", `query=${query}`];
  for (const [k, v] of Object.entries(variables))
    cli.push("-F", `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`);
  const out = ghJson(cli);
  if (out.errors) throw new Error(JSON.stringify(out.errors, null, 2));
  return out.data;
}

const org = graphql(
  `query($login: String!, $number: Int!) { organization(login: $login) { id projectV2(number: $number) { id title } projectsV2(first: 50) { nodes { number title url } } } }`,
  { login: OWNER, number: from },
).organization;
const existing = org.projectsV2.nodes.find((p) => p.title === title);
if (existing) {
  writeFileSync(projectFile, `${JSON.stringify({ number: existing.number, url: existing.url }, null, 2)}\n`);
  console.log(
    `já existe: "${title}" é o projeto ${existing.number} (${existing.url}); anotado em backlog/project.json`,
  );
  process.exit(0);
}
if (!org.projectV2) throw new Error(`projeto ${from} não encontrado em ${OWNER}`);
const copy = graphql(
  `mutation($projectId: ID!, $ownerId: ID!, $title: String!) { copyProjectV2(input: { projectId: $projectId, ownerId: $ownerId, title: $title, includeDraftIssues: false }) { projectV2 { number url } } }`,
  { projectId: org.projectV2.id, ownerId: org.id, title },
).copyProjectV2.projectV2;
writeFileSync(projectFile, `${JSON.stringify({ number: copy.number, url: copy.url }, null, 2)}\n`);
console.log(`criado: ${copy.url} (projeto ${copy.number}); agora: node scripts/github/configure-project.mjs`);
