#!/usr/bin/env node
// Creates or updates labels, milestones and issues in toneorg/app from scripts/github/backlog/.
// Idempotent: issues are matched by the `<!-- backlog:KEY -->` marker in their body.
//
//   node scripts/github/sync-issues.mjs            # apply
//   node scripts/github/sync-issues.mjs --dry-run  # print the plan only
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gh, ghJson, loadBacklog, REPO, renderBody } from "./lib.mjs";

const dryRun = process.argv.includes("--dry-run");
const log = (msg) => console.log(msg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => (s ?? "").replace(/\r\n/g, "\n").trim();

const { labels, milestones, issues } = loadBacklog();
log(
  `backlog: ${labels.length} labels, ${milestones.length} milestones, ${issues.length} issues${dryRun ? " (dry run)" : ""}`,
);

// 1. Labels
const existingLabels = new Map(
  ghJson(["label", "list", "--repo", REPO, "--limit", "200", "--json", "name,color,description"]).map((l) => [
    l.name,
    l,
  ]),
);
for (const label of labels) {
  const current = existingLabels.get(label.name);
  const same =
    current &&
    current.color.toLowerCase() === label.color.toLowerCase() &&
    (current.description ?? "") === label.description;
  if (same) continue;
  log(`${current ? "update" : "create"} label ${label.name}`);
  if (!dryRun)
    gh([
      "label",
      "create",
      label.name,
      "--repo",
      REPO,
      "--color",
      label.color,
      "--description",
      label.description,
      "--force",
    ]);
}

// 2. Milestones
const existingMilestones = ghJson(["api", `repos/${REPO}/milestones?state=all&per_page=100`]);
const milestoneNumberByKey = new Map();
for (const m of milestones) {
  const found = existingMilestones.find((x) => x.title === m.title);
  // Marcos sem data (G5): due_on é opcional.
  const dueArgs = m.due_on ? ["-f", `due_on=${m.due_on}T23:59:59Z`] : [];
  if (found) {
    milestoneNumberByKey.set(m.key, found.number);
    const same =
      (m.due_on ? (found.due_on ?? "").startsWith(m.due_on) : true) && (found.description ?? "") === m.description;
    if (!same) {
      log(`update milestone ${m.title}`);
      if (!dryRun)
        gh([
          "api",
          "-X",
          "PATCH",
          `repos/${REPO}/milestones/${found.number}`,
          ...dueArgs,
          "-f",
          `description=${m.description}`,
        ]);
    }
  } else {
    log(`create milestone ${m.title}`);
    if (!dryRun) {
      const created = ghJson([
        "api",
        "-X",
        "POST",
        `repos/${REPO}/milestones`,
        "-f",
        `title=${m.title}`,
        ...dueArgs,
        "-f",
        `description=${m.description}`,
      ]);
      milestoneNumberByKey.set(m.key, created.number);
    }
  }
}
const milestoneTitleByKey = new Map(milestones.map((m) => [m.key, m.title]));

// 3. Issues: first pass creates missing ones, second pass writes bodies with resolved dependency numbers.
const existingIssues = ghJson([
  "issue",
  "list",
  "--repo",
  REPO,
  "--state",
  "all",
  "--limit",
  "500",
  "--json",
  "number,title,body,labels,milestone,assignees",
]);
const numberByKey = new Map();
for (const issue of existingIssues) {
  const m = issue.body?.match(/<!-- backlog:([A-Z0-9-]+) -->/);
  if (m) numberByKey.set(m[1], issue.number);
}

function bodyFile(key, content) {
  const path = join(tmpdir(), `tone-backlog-${key}.md`);
  writeFileSync(path, content);
  return path;
}

for (const issue of issues) {
  if (numberByKey.has(issue.key)) continue;
  log(`create #? ${issue.key} ${issue.title}`);
  if (dryRun) continue;
  const args = [
    "issue",
    "create",
    "--repo",
    REPO,
    "--title",
    issue.title,
    "--body-file",
    bodyFile(issue.key, renderBody(issue, null)),
    "--milestone",
    milestoneTitleByKey.get(issue.milestone),
  ];
  for (const label of issue.labels) args.push("--label", label);
  for (const a of issue.assignees) args.push("--assignee", a);
  const url = gh(args);
  await sleep(800); // stays under GitHub's content-creation rate limit
  const number = Number(url.split("/").pop());
  numberByKey.set(issue.key, number);
  log(`  -> #${number}`);
}

// Second pass: bring every issue in line with the file (title, body with resolved deps, labels, milestone, assignees).
const byNumber = new Map(existingIssues.map((i) => [i.number, i]));
for (const issue of issues) {
  const number = numberByKey.get(issue.key);
  if (!number) continue; // dry run of a not-yet-created issue
  const wantBody = renderBody(issue, numberByKey);
  const current = byNumber.get(number);
  const currentLabels = new Set((current?.labels ?? []).map((l) => l.name));
  const wantLabels = new Set(issue.labels);
  const labelsDiffer = currentLabels.size !== wantLabels.size || [...wantLabels].some((l) => !currentLabels.has(l));
  const currentAssignees = new Set((current?.assignees ?? []).map((a) => a.login));
  const assigneesDiffer =
    currentAssignees.size !== issue.assignees.length || issue.assignees.some((a) => !currentAssignees.has(a));
  const needsEdit =
    !current ||
    current.title !== issue.title ||
    norm(current.body) !== norm(wantBody) ||
    labelsDiffer ||
    current.milestone?.title !== milestoneTitleByKey.get(issue.milestone) ||
    assigneesDiffer;
  if (!needsEdit) continue;
  log(`edit #${number} ${issue.key}`);
  if (dryRun) continue;
  const args = [
    "issue",
    "edit",
    String(number),
    "--repo",
    REPO,
    "--title",
    issue.title,
    "--body-file",
    bodyFile(issue.key, wantBody),
    "--milestone",
    milestoneTitleByKey.get(issue.milestone),
  ];
  for (const l of currentLabels) if (!wantLabels.has(l)) args.push("--remove-label", l);
  for (const l of wantLabels) if (!currentLabels.has(l)) args.push("--add-label", l);
  for (const a of currentAssignees) if (!issue.assignees.includes(a)) args.push("--remove-assignee", a);
  for (const a of issue.assignees) if (!currentAssignees.has(a)) args.push("--add-assignee", a);
  gh(args);
  await sleep(800);
}

log("done");
if (!dryRun) {
  const table = issues.map((i) => `${i.key}\t#${numberByKey.get(i.key)}\t${i.title}`).join("\n");
  writeFileSync(join(tmpdir(), "tone-backlog-numbers.tsv"), table);
  log(`issue numbers written to ${join(tmpdir(), "tone-backlog-numbers.tsv")}`);
}
