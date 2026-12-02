// Helpers shared by the backlog scripts: frontmatter parsing, gh calls, repo constants.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = "toneorg/tone";
export const OWNER = "toneorg";
export const MARKER = (key) => `<!-- backlog:${key} -->`;

const here = dirname(fileURLToPath(import.meta.url));
export const BACKLOG_DIR = join(here, "backlog");
export const ISSUES_DIR = join(BACKLOG_DIR, "issues");

/** Runs `gh` with arguments and returns stdout as a string. */
export function gh(args, { input, allowFail = false } = {}) {
  try {
    return execFileSync("gh", args, {
      encoding: "utf8",
      input,
      stdio: ["pipe", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch (error) {
    if (allowFail) return null;
    const stderr = error.stderr?.toString() ?? "";
    throw new Error(`gh ${args.join(" ")} failed: ${stderr || error.message}`);
  }
}

export function ghJson(args, opts) {
  const out = gh(args, opts);
  return out ? JSON.parse(out) : null;
}

/** Parses the tiny frontmatter dialect used in backlog/issues/*.md. */
export function parseIssueFile(path) {
  const raw = readFileSync(path, "utf8");
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error(`${path}: frontmatter missing`);
  const [, head, body] = match;
  const meta = {};
  for (const line of head.split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (/^".*"$/.test(value)) {
      value = value.slice(1, -1);
    }
    meta[key] = value;
  }
  for (const required of ["key", "title", "labels", "milestone"]) {
    if (meta[required] === undefined) throw new Error(`${path}: frontmatter needs ${required}`);
  }
  meta.assignees ??= [];
  meta.deps ??= [];
  meta.estimate ??= "";
  return { ...meta, body: body.trim(), path };
}

export function loadBacklog() {
  const labels = JSON.parse(readFileSync(join(BACKLOG_DIR, "labels.json"), "utf8"));
  const milestones = JSON.parse(readFileSync(join(BACKLOG_DIR, "milestones.json"), "utf8"));
  const issues = readdirSync(ISSUES_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => parseIssueFile(join(ISSUES_DIR, f)));
  validate({ labels, milestones, issues });
  return { labels, milestones, issues };
}

function validate({ labels, milestones, issues }) {
  const labelNames = new Set(labels.map((l) => l.name));
  const milestoneKeys = new Set(milestones.map((m) => m.key));
  const keys = new Set();
  const problems = [];
  for (const issue of issues) {
    if (keys.has(issue.key)) problems.push(`${issue.key}: duplicated key`);
    keys.add(issue.key);
    if (!milestoneKeys.has(issue.milestone)) problems.push(`${issue.key}: unknown milestone ${issue.milestone}`);
    for (const label of issue.labels) if (!labelNames.has(label)) problems.push(`${issue.key}: unknown label ${label}`);
    if (!issue.labels.some((l) => l.startsWith("area/"))) problems.push(`${issue.key}: needs an area/ label`);
    if (!issue.labels.some((l) => l.startsWith("tipo/"))) problems.push(`${issue.key}: needs a tipo/ label`);
    if (!issue.labels.some((l) => l.startsWith("prio/"))) problems.push(`${issue.key}: needs a prio/ label`);
  }
  for (const issue of issues) {
    for (const dep of issue.deps) {
      if (!keys.has(dep)) problems.push(`${issue.key}: unknown dependency ${dep}`);
      if (dep === issue.key) problems.push(`${issue.key}: depends on itself`);
    }
  }
  // Cycle check (DFS).
  const byKey = new Map(issues.map((i) => [i.key, i]));
  const state = new Map();
  const visit = (key, stack) => {
    if (state.get(key) === "done") return;
    if (state.get(key) === "active") {
      problems.push(`dependency cycle: ${[...stack, key].join(" -> ")}`);
      return;
    }
    state.set(key, "active");
    for (const dep of byKey.get(key)?.deps ?? []) visit(dep, [...stack, key]);
    state.set(key, "done");
  };
  for (const key of keys) visit(key, []);
  if (problems.length) throw new Error(`backlog invalid:\n  ${problems.join("\n  ")}`);
}

/** Final issue body: marker, body, and a dependency section resolved to issue numbers when known. */
export function renderBody(issue, numberByKey) {
  const deps = issue.deps.length
    ? issue.deps.map((k) => (numberByKey?.get(k) ? `- #${numberByKey.get(k)} (${k})` : `- ${k}`)).join("\n")
    : "- nenhuma";
  const estimate = issue.estimate ? `\n\nEstimativa: ${issue.estimate}` : "";
  const body = issue.body.includes("## Depende de")
    ? issue.body.replace(/## Depende de\n[\s\S]*?(?=\n## |$)/, `## Depende de\n\n${deps}\n`)
    : `${issue.body}\n\n## Depende de\n\n${deps}`;
  return `${MARKER(issue.key)}\n${body.trim()}${estimate}\n`;
}
