/** check:copy: the lexical checks on every draft sentence (ADR 0002). */
import type { FactTable } from "../facts/load.js";
import { factText, type Fact } from "../facts/schema.js";
import { acronyms, numbers } from "../lib/text.js";
import type { PlannedBlock } from "../brief/plan.js";
import { loadDraft, type Draft } from "./draft.js";

export interface SentenceIssue { sentence: number; text: string; problem: string }

export type CopyState = "missing" | "invalid" | "stale" | "failing" | "passing" | "skipped";

export interface CopyCheck {
  block: string;
  state: CopyState;
  issues: SentenceIssue[];
  draft?: Draft;
  error?: string;
}

/** Claims that must be backed by a cited fact stating the same thing. */
export const sensitive: { name: string; re: RegExp }[] = [
  { name: "staatliche Anerkennung", re: /staatlich(e|en)? anerkannt|staatliche[nr]? Anerkennung/i },
  { name: "Approbation", re: /Approbation/i },
  { name: "Akkreditierung", re: /akkreditiert|Akkreditierung/i },
  { name: "ZFU", re: /\bZFU\b|Zentralstelle für Fernunterricht/i },
  { name: "Psychotherapie", re: /Psychotherapeut|Psychotherapie/i },
];

const formalAddress = /\b(Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)\b/;
const lowercaseDu = /\b(du|dich|dir|dein|deine|deinen|deinem|deiner|deines)\b/;

export function checkSentence(text: string, cited: Fact[]): string[] {
  const problems: string[] = [];
  const haystack = cited.map(factText).join(" ");
  const nums = new Set(numbers(haystack));
  for (const n of numbers(text)) if (!nums.has(n)) problems.push(`number ${n} is not in the cited facts`);
  const acr = new Set(acronyms(haystack));
  for (const a of acronyms(text)) if (!acr.has(a)) problems.push(`"${a}" is not in the cited facts`);
  for (const s of sensitive) {
    if (s.re.test(text) && !s.re.test(haystack)) problems.push(`mentions ${s.name}, but no cited fact states it`);
  }
  const m = formalAddress.exec(text);
  if (m) problems.push(`formal address "${m[0]}": write informally (Du)`);
  const d = lowercaseDu.exec(text);
  if (d) problems.push(`"${d[0]}": capitalise the informal address (Du, Dich, Dir, Dein …)`);
  if (/\n|\s{2,}/.test(text)) problems.push("contains line breaks or doubled spaces");
  return problems;
}

export function checkCopy(t: FactTable, block: PlannedBlock, programme: string): CopyCheck {
  const id = block.spec.id;
  if (block.skipped) return { block: id, state: "skipped", issues: [] };
  const { draft, error } = loadDraft(programme, id);
  if (error) return { block: id, state: "invalid", issues: [], error };
  if (!draft) return { block: id, state: "missing", issues: [] };
  if (draft.block !== id) return { block: id, state: "invalid", issues: [], error: `"block" must be "${id}"`, draft };
  if (draft.briefHash !== block.briefHash) return { block: id, state: "stale", issues: [], draft };
  const allowed = new Map(block.facts.map((f) => [f.id, f]));
  const issues: SentenceIssue[] = [];
  draft.sentences.forEach((s, i) => {
    const push = (problem: string) => issues.push({ sentence: i + 1, text: s.text, problem });
    if (s.facts.length === 0) push("cites no facts");
    const cited: Fact[] = [];
    for (const fid of s.facts) {
      const f = allowed.get(fid);
      if (!f) push(t.byId.has(fid) ? `fact ${fid} is not in this block's brief` : `fact ${fid} does not exist`);
      else cited.push(f);
    }
    for (const p of checkSentence(s.text, cited)) push(p);
  });
  return { block: id, state: issues.length ? "failing" : "passing", issues, draft };
}
