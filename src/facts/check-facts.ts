/** check:facts: every agent fact is backed by a verbatim excerpt at its stated location. */
import { readJson, exists } from "../lib/fs.js";
import { paths } from "../lib/paths.js";
import { acronyms, normalise, numbers } from "../lib/text.js";
import { root } from "../lib/paths.js";
import path from "node:path";
import { AgentFile, type AgentFact } from "./schema.js";
import { agentPrefix, extractBriefs, type ExtractBrief } from "./agent-briefs.js";
import { textAt } from "./story.js";

export interface FactIssue { fact?: string; brief?: string; problem: string }

export interface FactsCheck {
  programme: string;
  issues: FactIssue[];
  /** Briefs with no entry or an entry for an older brief hash. */
  pending: string[];
  stale: string[];
  facts: number;
}

export function loadAgentFile(programme: string): AgentFile | undefined {
  const file = paths.facts(programme, "agent");
  if (!exists(file)) return undefined;
  return AgentFile.parse(readJson(file));
}

const cache = new Map<string, unknown>();
function loadJson(file: string): unknown {
  if (!cache.has(file)) cache.set(file, readJson(path.join(root, file)));
  return cache.get(file);
}

export function checkFact(f: AgentFact, briefs: Map<string, ExtractBrief>, prefix: string): string[] {
  const problems: string[] = [];
  if (!f.id.startsWith(`${prefix}.txt.`)) problems.push(`id must start with "${prefix}.txt."`);
  const brief = briefs.get(f.brief);
  if (!brief) problems.push(`brief "${f.brief}" does not exist`);
  if (!f.source.pointer) problems.push("source.pointer missing");
  if (brief && f.source.file !== brief.file) problems.push(`source.file must be "${brief.file}"`);
  if (brief && f.source.pointer && !brief.units.some((u) => u.pointer === f.source.pointer)) {
    problems.push(`pointer ${f.source.pointer} is not a unit of brief ${f.brief}`);
  }
  if (problems.length) return problems;
  const text = textAt(loadJson(f.source.file), f.source.pointer!);
  if (text === undefined) return [`nothing at ${f.source.pointer}`];
  const excerpt = normalise(f.source.excerpt);
  if (!excerpt) problems.push("excerpt is empty");
  else if (!normalise(text).includes(excerpt)) problems.push(`excerpt not found verbatim at ${f.source.pointer}`);
  const ex = new Set(numbers(excerpt));
  for (const n of numbers(f.value)) if (!ex.has(n)) problems.push(`number ${n} in value is not in the excerpt`);
  const exA = new Set(acronyms(excerpt));
  for (const a of acronyms(f.value)) if (!exA.has(a)) problems.push(`"${a}" in value is not in the excerpt`);
  return problems;
}

export function checkFacts(programme: string): FactsCheck {
  cache.clear();
  const briefs = new Map(extractBriefs(programme).map((b) => [b.id, b]));
  const file = loadAgentFile(programme);
  const result: FactsCheck = { programme, issues: [], pending: [], stale: [], facts: file?.facts.length ?? 0 };
  for (const b of briefs.values()) {
    const entry = file?.briefs[b.id];
    if (!entry) result.pending.push(b.id);
    else if (entry.briefHash !== b.hash) result.stale.push(b.id);
  }
  if (!file) return result;
  const prefix = agentPrefix(programme);
  const ids = new Set<string>();
  for (const f of file.facts) {
    if (ids.has(f.id)) result.issues.push({ fact: f.id, problem: "duplicate id" });
    ids.add(f.id);
    for (const problem of checkFact(f, briefs, prefix)) result.issues.push({ fact: f.id, brief: f.brief, problem });
    if (file.briefs[f.brief]?.skipped) result.issues.push({ fact: f.id, problem: `brief ${f.brief} is marked skipped but has facts` });
  }
  for (const id of Object.keys(file.briefs)) {
    if (!briefs.has(id)) result.issues.push({ brief: id, problem: "brief no longer exists; remove its entry and facts" });
  }
  return result;
}
