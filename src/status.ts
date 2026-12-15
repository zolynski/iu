/** status: per programme, what is done, missing, stale or failing, and what comes next. */
import type { Programme } from "./config/programmes.js";
import { glossaryId } from "./fetch/fetch.js";
import fs from "node:fs";
import path from "node:path";
import { programmes } from "./config/programmes.js";
import { exists } from "./lib/fs.js";
import { paths } from "./lib/paths.js";
import { checkFacts } from "./facts/check-facts.js";
import { readiness } from "./render/readiness.js";

function newestMtime(dirs: string[]): number {
  let newest = 0;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) newest = Math.max(newest, fs.statSync(path.join(dir, f)).mtimeMs);
  }
  return newest;
}

/** Rendered output is current when it is newer than every input render reads; comparisons read the other programmes' drafts too. */
function renderCurrent(id: string): boolean {
  const out = paths.out(id, "content.json");
  if (!exists(out)) return false;
  const inputs = [id, glossaryId].map((x) => path.dirname(paths.facts(x, "agent")))
    .concat(programmes.flatMap((x) => [path.dirname(paths.draft(x.id, "_")), path.dirname(paths.verdicts(x.id, "_"))]));
  return fs.statSync(out).mtimeMs >= newestMtime(inputs);
}

function factsLine(id: string): { line: string; next?: string } {
  const r = checkFacts(id);
  const ok = !r.issues.length && !r.pending.length && !r.stale.length;
  const line = `extract-facts  ${ok ? "✓" : "✗"} ${r.facts} facts · ${r.pending.length} briefs pending · ${r.stale.length} stale · ${r.issues.length} issues`;
  return { line, next: ok ? undefined : `/extract-facts ${id}` };
}

export function status(selected: Programme[], withGlossary: boolean): void {
  if (withGlossary) {
    const g = factsLine(glossaryId);
    console.log(`${glossaryId}\n  ${g.line}${g.next ? `\n  next: ${g.next}` : ""}`);
  }
  for (const p of selected) {
    console.log(p.id);
    if (!exists(paths.manifest(p.id))) { console.log("  sources        ✗ missing\n  next: npm run pipeline -- fetch"); continue; }
    if (!exists(paths.facts(p.id, "structured"))) { console.log("  extract        ✗ missing\n  next: npm run pipeline -- extract"); continue; }
    const f = factsLine(p.id);
    console.log(`  ${f.line}`);
    if (!exists(paths.facts(p.id, "derived"))) { console.log("  reconcile      ✗ missing\n  next: npm run pipeline -- reconcile"); continue; }
    const r = readiness(p);
    const counts: Record<string, string[]> = {};
    for (const [id] of r.blocks) {
      const d = r.describe(id);
      const key = d.startsWith("skipped") ? "skipped" : d === "ready" ? "ready" : d.replace(/^not ready: /, "");
      (counts[key] ??= []).push(id);
    }
    for (const [k, ids] of Object.entries(counts)) console.log(`  ${k.padEnd(14)} ${ids.length}: ${ids.join(", ")}`);
    const copyTodo = [...r.blocks.values()].filter((s) => !s.block.skipped && s.copy.state !== "passing");
    const reviewTodo = [...r.blocks.values()].filter((s) => !s.block.skipped && s.copy.state === "passing" && s.support.state !== "supported");
    const next = f.next ?? (copyTodo.length ? `npm run pipeline -- brief --programme ${p.id}, then /write-copy ${p.id}`
      : reviewTodo.length ? `npm run pipeline -- review-items --programme ${p.id}, then /review-support ${p.id}`
      : renderCurrent(p.id) ? "nothing to do: out/ is current"
      : `npm run pipeline -- render --programme ${p.id}`);
    console.log(`  next: ${next}`);
  }
}
