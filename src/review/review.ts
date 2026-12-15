/** review-items and check:support: the independent support review (ADR 0002, ADR 0010). */
import fs from "node:fs";
import type { FactTable } from "../facts/load.js";
import type { Fact } from "../facts/schema.js";
import { hashValue } from "../lib/hash.js";
import { listFiles, writeJson } from "../lib/fs.js";
import { paths, rel } from "../lib/paths.js";
import { checkCopy } from "../checks/check-copy.js";
import { loadVerdicts, type Sentence } from "../checks/draft.js";
import type { PlannedBlock } from "../brief/plan.js";

export function sentenceHash(s: Sentence): string {
  return hashValue({ text: s.text, facts: s.facts });
}

function factView(f: Fact): unknown {
  if (f.kind === "derived") return { id: f.id, label: f.label, value: f.value, formula: f.formula, derivedFrom: f.derivedFrom };
  return { id: f.id, label: f.label, value: f.value, excerpt: f.source.excerpt };
}

export function factsHash(t: FactTable, s: Sentence): string {
  return hashValue(s.facts.map((id) => { const f = t.byId.get(id); return f ? factView(f) : id; }));
}

export interface ReviewItem {
  sentenceHash: string;
  factsHash: string;
  text: string;
  facts: unknown[];
}

/** One item per sentence of every draft that passes check:copy. Only the sentence and its cited facts. */
export function writeReviewItems(t: FactTable, planned: PlannedBlock[]): { block: string; items: number; open: number }[] {
  const p = t.programme;
  for (const f of listFiles(paths.reviewDir(p.id), ".items.json")) fs.rmSync(f);
  const out: { block: string; items: number; open: number }[] = [];
  for (const b of planned) {
    const copy = checkCopy(t, b, p.id);
    if (copy.state !== "passing" || !copy.draft) continue;
    const existing = new Map((loadVerdicts(p.id, b.spec.id).file?.verdicts ?? []).map((v) => [v.sentenceHash, v]));
    const items: ReviewItem[] = copy.draft.sentences.map((s) => ({
      sentenceHash: sentenceHash(s), factsHash: factsHash(t, s), text: s.text,
      facts: s.facts.map((id) => factView(t.byId.get(id)!)),
    }));
    const open = items.filter((i) => existing.get(i.sentenceHash)?.factsHash !== i.factsHash).length;
    writeJson(paths.reviewItems(p.id, b.spec.id), {
      block: b.spec.id,
      target: rel(paths.verdicts(p.id, b.spec.id)),
      instructions: "For each item, judge only from the facts given: do they state everything the sentence claims? Record supported/unsupported with a one-line reason.",
      items,
    });
    out.push({ block: b.spec.id, items: items.length, open });
  }
  return out;
}

export type SupportState = "not-ready" | "missing" | "invalid" | "incomplete" | "unsupported" | "supported" | "skipped";

export interface SupportCheck { block: string; state: SupportState; problems: string[] }

export function checkSupport(t: FactTable, b: PlannedBlock): SupportCheck {
  const p = t.programme;
  const id = b.spec.id;
  if (b.skipped) return { block: id, state: "skipped", problems: [] };
  const copy = checkCopy(t, b, p.id);
  if (copy.state !== "passing" || !copy.draft) return { block: id, state: "not-ready", problems: [`check:copy is ${copy.state}`] };
  const { file, error } = loadVerdicts(p.id, id);
  if (error) return { block: id, state: "invalid", problems: [error] };
  if (!file) return { block: id, state: "missing", problems: ["no verdicts"] };
  const byHash = new Map(file.verdicts.map((v) => [v.sentenceHash, v]));
  const problems: string[] = [];
  let unsupported = false;
  copy.draft.sentences.forEach((s, i) => {
    const v = byHash.get(sentenceHash(s));
    if (!v) problems.push(`sentence ${i + 1}: no verdict`);
    else if (v.factsHash !== factsHash(t, s)) problems.push(`sentence ${i + 1}: verdict is for older facts`);
    else if (v.verdict === "unsupported") { unsupported = true; problems.push(`sentence ${i + 1}: unsupported — ${v.reason}`); }
  });
  const state: SupportState = unsupported ? "unsupported" : problems.length ? "incomplete" : "supported";
  return { block: id, state, problems };
}
