import { selectProgrammes, type Programme } from "./config/programmes.js";
import { fetchAll, glossaryId } from "./fetch/fetch.js";
import { writeStructured } from "./facts/structured.js";
import { writeExtractBriefs } from "./facts/agent-briefs.js";
import { checkFacts } from "./facts/check-facts.js";
import { loadFactTable } from "./facts/load.js";
import { reconcile } from "./reconcile/reconcile.js";
import { writeBriefs } from "./brief/brief.js";
import { planBlocks } from "./brief/plan.js";
import { checkCopy } from "./checks/check-copy.js";
import { lintUiCopy } from "./checks/ui-copy.js";
import { checkSupport, writeReviewItems } from "./review/review.js";
import { renderProgramme, writeIndex } from "./render/render.js";
import type { Readiness } from "./render/readiness.js";
import { status } from "./status.js";

const usage = `Usage: npm run pipeline -- <command> [--programme <id>]

  status          what is done, missing, stale, failing; what comes next
  fetch           download sources (--refresh to re-fetch)
  extract         structured facts + extract-facts briefs
  check:facts     verify agent facts against their excerpts
  reconcile       derived facts, source conflicts
  brief           write-copy briefs
  check:copy      lexical, voice and hash checks on drafts
  review-items    one item per sentence for the review pass
  check:support   every sentence has a current "supported" verdict
  render          HTML, content.json, report, test index`;

process.stdout.on("error", (e: NodeJS.ErrnoException) => { if (e.code !== "EPIPE") throw e; });

const [command, ...rest] = process.argv.slice(2);
const option = (name: string) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined; };
const flag = (name: string) => rest.includes(`--${name}`);

const only = option("programme");
const selected: Programme[] = only === glossaryId ? [] : selectProgrammes(only);
const withGlossary = !only || only === glossaryId;
let failed = false;

switch (command) {
  case "status":
    status(selected, withGlossary);
    break;
  case "fetch":
    await fetchAll(selected, flag("refresh"));
    break;
  case "extract":
    for (const p of selected) {
      const n = writeStructured(p);
      console.log(`${p.id}: ${n} structured facts, ${writeExtractBriefs(p.id).length} extract briefs → work/${p.id}/extract/`);
    }
    if (withGlossary) console.log(`${glossaryId}: ${writeExtractBriefs(glossaryId).length} extract briefs → work/${glossaryId}/extract/`);
    break;
  case "check:facts":
    for (const id of [...selected.map((p) => p.id), ...(withGlossary ? [glossaryId] : [])]) {
      const r = checkFacts(id);
      const ok = !r.issues.length && !r.pending.length && !r.stale.length;
      console.log(`${id}: ${r.facts} agent facts · ${r.issues.length} issues · ${r.pending.length} pending · ${r.stale.length} stale ${ok ? "✓" : "✗"}`);
      for (const i of r.issues) console.log(`  ✗ ${i.fact ?? i.brief}: ${i.problem}`);
      if (r.pending.length) console.log(`  pending: ${r.pending.join(", ")}`);
      if (r.stale.length) console.log(`  stale:   ${r.stale.join(", ")}`);
      if (!ok) failed = true;
    }
    break;
  case "reconcile":
    for (const p of selected) {
      const r = reconcile(p);
      console.log(`${p.id}: ${r.facts.length} derived facts, ${r.conflicts.length} conflicts`);
      for (const c of r.conflicts) console.log(`  ! ${c.topic}: ${c.detail}`);
    }
    break;
  case "brief":
    for (const p of selected) {
      const blocking = [p.id, glossaryId].map(checkFacts).filter((r) => r.issues.length || r.pending.length || r.stale.length);
      if (blocking.length) {
        console.log(`${p.id}: agent facts incomplete (${blocking.map((r) => r.programme).join(", ")}); finish /extract-facts first so briefs see every fact`);
        failed = true;
        continue;
      }
      const t = loadFactTable(p);
      const planned = writeBriefs(t);
      const todo = planned.filter((b) => !b.skipped && checkCopy(t, b, p.id).state !== "passing");
      console.log(`${p.id}: ${planned.filter((b) => !b.skipped).length} briefs → work/${p.id}/write/ · ${todo.length} to write: ${todo.map((b) => b.spec.id).join(", ") || "none"}`);
      for (const b of planned.filter((x) => x.skipped)) console.log(`  skipped ${b.spec.id}: ${b.skipped}`);
    }
    break;
  case "check:copy":
    for (const p of selected) {
      const t = loadFactTable(p);
      for (const problem of lintUiCopy(t)) { console.log(`${p.id}: UI copy ✗ ${problem}`); failed = true; }
      for (const b of planBlocks(t)) {
        const c = checkCopy(t, b, p.id);
        if (c.state === "skipped") continue;
        console.log(`${p.id}/${b.spec.id}: ${c.state}${c.error ? ` — ${c.error}` : ""}`);
        for (const i of c.issues) console.log(`  ✗ S${i.sentence} „${i.text}“: ${i.problem}`);
        if (c.state !== "passing") failed = true;
      }
    }
    break;
  case "review-items":
    for (const p of selected) {
      const t = loadFactTable(p);
      const r = writeReviewItems(t, planBlocks(t));
      console.log(`${p.id}: ${r.length} blocks → work/${p.id}/review/ · ${r.reduce((a, x) => a + x.open, 0)} sentences need a verdict`);
      for (const x of r.filter((y) => y.open)) console.log(`  ${x.block}: ${x.open}/${x.items}`);
    }
    break;
  case "check:support":
    for (const p of selected) {
      const t = loadFactTable(p);
      for (const b of planBlocks(t)) {
        const s = checkSupport(t, b);
        if (s.state === "skipped") continue;
        console.log(`${p.id}/${b.spec.id}: ${s.state}`);
        for (const x of s.problems) console.log(`  ✗ ${x}`);
        if (s.state !== "supported") failed = true;
      }
    }
    break;
  case "render": {
    const cache = new Map<string, Readiness>();
    for (const p of selected) {
      const r = renderProgramme(p, cache);
      console.log(`${p.id}: ${r.ok ? "✓ rendered" : "✗ not rendered"} · ${r.variants.filter((v) => v.file).length} test pages${r.standalone ? " + standalone" : ""}`);
      for (const e of r.errors) console.log(`  ✗ ${e}`);
      for (const v of r.variants.filter((x) => x.skipped && r.ok)) console.log(`  – ${v.id}: ${v.skipped}`);
      if (!r.ok) failed = true;
    }
    writeIndex();
    console.log("→ out/index.html");
    break;
  }
  default:
    console.log(usage);
    if (command) process.exitCode = 2;
}
if (failed) process.exitCode = 1;
