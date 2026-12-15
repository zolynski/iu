/** brief: one self-contained write brief per narrative block (step 5). */
import fs from "node:fs";
import type { FactTable } from "../facts/load.js";
import type { Fact } from "../facts/schema.js";
import { listFiles, writeFile, writeJson } from "../lib/fs.js";
import { paths, rel } from "../lib/paths.js";
import { checkCopy } from "../checks/check-copy.js";
import { loadVerdicts } from "../checks/draft.js";
import { planBlocks, type PlannedBlock } from "./plan.js";

function factLine(f: Fact): string {
  const value = typeof f.value === "string" ? f.value : JSON.stringify(f.value);
  const lines = [`- **\`${f.id}\`** (${f.label}): ${value}`];
  if (f.kind === "agent") lines.push(`  - Quelle: „${f.source.excerpt}“`);
  if (f.kind === "derived") lines.push(`  - Berechnet: ${f.formula} aus ${f.derivedFrom.join(", ")}`);
  return lines.join("\n");
}

function previousProblems(t: FactTable, b: PlannedBlock): string[] {
  const out: string[] = [];
  const copy = checkCopy(t, b, t.programme.id);
  if (copy.state === "invalid") out.push(`- Draft invalid: ${copy.error}`);
  for (const i of copy.issues) out.push(`- Satz ${i.sentence} („${i.text}“): ${i.problem}`);
  const v = loadVerdicts(t.programme.id, b.spec.id).file;
  for (const x of v?.verdicts ?? []) if (x.verdict === "unsupported") out.push(`- Review: ${x.reason}`);
  return out;
}

function render(t: FactTable, b: PlannedBlock): string {
  const p = t.programme;
  const problems = previousProblems(t, b);
  return `# Write brief: ${p.id} / ${b.spec.id}

- Block: \`${b.spec.id}\`
- Brief hash: \`${b.briefHash}\`
- Target: \`${rel(paths.draft(p.id, b.spec.id))}\`
- Check: \`npm run pipeline -- check:copy --programme ${p.id}\`

## Purpose

${b.spec.purpose}

Length: ${b.spec.length}.

## Rules

- German, informal and capitalised: Du, Dich, Dir, Dein. Never "Sie".
- Plain words, short sentences. A term a prospect may not know (ECTS, ZFU,
  Wahlpflicht, Zeitmodell …) is explained the first time only if a fact below
  explains it, and then that fact is cited; otherwise use the term unexplained.
- Every sentence lists the IDs of the facts it relies on, from the list below
  only. Say nothing the cited facts don't state: no general knowledge, no
  marketing claims, no comparisons with other universities.
- Every number in a sentence appears in its cited facts. Write amounts as in the
  facts (e.g. 1.444 € or 1444 €), no rounding.
- No campaign codes, discounts, countdowns or scarcity.

## Output

Write \`${rel(paths.draft(p.id, b.spec.id))}\`:

\`\`\`json
{
  "block": "${b.spec.id}",
  "briefHash": "${b.briefHash}",
  "sentences": [
    { "text": "…", "facts": ["${p.prefix}.…"] }
  ]
}
\`\`\`

Then run the check and fix until it passes.
${problems.length ? `\n## Problems with the current draft\n\n${problems.join("\n")}\n` : ""}
## Facts

${b.facts.map(factLine).join("\n")}
`;
}

export function writeBriefs(t: FactTable): PlannedBlock[] {
  const p = t.programme;
  const planned = planBlocks(t);
  for (const f of listFiles(paths.writeBriefDir(p.id), ".brief.md")) fs.rmSync(f);
  for (const b of planned) if (!b.skipped) writeFile(paths.writeBrief(p.id, b.spec.id), render(t, b));
  writeJson(`${paths.writeBriefDir(p.id)}/_skipped.json`, Object.fromEntries(planned.filter((b) => b.skipped).map((b) => [b.spec.id, b.skipped])));
  return planned;
}
