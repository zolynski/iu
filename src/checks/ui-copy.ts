/** UI copy lint (ADR 0009): fixed strings may carry no facts. */
import type { FactTable } from "../facts/load.js";
import { normalise } from "../lib/text.js";
import { uiCopy } from "../structure/1a.js";

function strings(x: unknown, path: string, out: [string, string][]): [string, string][] {
  if (typeof x === "string") out.push([path, x]);
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) strings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** Programme-specific strings a heading or label must not contain: course and career titles, names. */
function factStrings(t: FactTable): string[] {
  const out: string[] = [];
  for (const f of t.facts) {
    if (f.kind !== "structured") continue;
    const v = f.value as { title?: unknown } | string;
    const s = typeof v === "string" ? v : typeof v?.title === "string" ? v.title : undefined;
    if (s && s.length >= 12) out.push(normalise(s).toLowerCase());
  }
  return out;
}

export function lintUiCopy(t: FactTable): string[] {
  const problems: string[] = [];
  const facts = factStrings(t);
  for (const [path, s] of strings(uiCopy, "", [])) {
    if (/\d/.test(s)) problems.push(`${path}: contains a digit ("${s}")`);
    if (/€|Euro|ECTS-Punkte|Monaten?\b/.test(s)) problems.push(`${path}: states an amount or duration ("${s}")`);
    const low = normalise(s).toLowerCase();
    for (const f of facts) if (low.includes(f)) problems.push(`${path}: contains programme fact "${f}"`);
    if (/\b(du|dich|dir|dein\w*)\b/.test(s)) problems.push(`${path}: capitalise the informal address ("${s}")`);
  }
  return problems;
}
