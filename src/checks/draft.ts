import { z } from "zod";
import { readJson, exists } from "../lib/fs.js";
import { paths } from "../lib/paths.js";

export const Sentence = z.object({
  text: z.string().min(1),
  facts: z.array(z.string()),
});
export type Sentence = z.infer<typeof Sentence>;

/** drafts/<p>/<block>.json: written by Claude Code (write-copy). */
export const Draft = z.object({
  block: z.string(),
  briefHash: z.string(),
  sentences: z.array(Sentence).min(1),
});
export type Draft = z.infer<typeof Draft>;

export const Verdict = z.object({
  sentenceHash: z.string(),
  factsHash: z.string(),
  verdict: z.enum(["supported", "unsupported"]),
  reason: z.string(),
});

/** verdicts/<p>/<block>.json: written by the review subagent (review-support). */
export const VerdictFile = z.object({
  block: z.string(),
  verdicts: z.array(Verdict),
});
export type VerdictFile = z.infer<typeof VerdictFile>;

export function loadDraft(programme: string, block: string): { draft?: Draft; error?: string } {
  const file = paths.draft(programme, block);
  if (!exists(file)) return {};
  const r = Draft.safeParse(readJson(file));
  return r.success ? { draft: r.data } : { error: `draft does not match the schema: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
}

export function loadVerdicts(programme: string, block: string): { file?: VerdictFile; error?: string } {
  const f = paths.verdicts(programme, block);
  if (!exists(f)) return {};
  const r = VerdictFile.safeParse(readJson(f));
  return r.success ? { file: r.data } : { error: `verdict file does not match the schema: ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
}
