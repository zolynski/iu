import { z } from "zod";

export const SourceRef = z.object({
  url: z.string(),
  file: z.string(),
  pointer: z.string().optional(),
  page: z.number().int().positive().optional(),
  /** Filled by code from the manifest; agent facts may omit it. */
  fetchedAt: z.string().optional(),
  excerpt: z.string(),
});
export type SourceRef = z.infer<typeof SourceRef>;

/** Topics an agent fact can carry. Blocks select agent facts by topic. */
export const Topic = z.enum([
  "intro", // what the programme is about
  "content", // what you learn, focus areas, specialisation tracks
  "practice", // internships, practical projects, Präsenzphasen
  "career", // careers and fields of work
  "approbation", // psychotherapy / Approbation path
  "state-recognition", // staatliche Anerkennung of the profession
  "admission", // who can apply
  "recognition", // Anerkennung of prior learning
  "flexibility", // time models, studying alongside job/family, exams
  "start", // when you can start, trial month
  "costs", // fees, funding, financing options
  "advice", // Studienberatung
  "faq", // question/answer content
  "glossary", // explanation of a term
  "other",
]);
export type Topic = z.infer<typeof Topic>;

const base = {
  id: z.string().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/),
  /** Short German label shown in review mode and briefs. */
  label: z.string().min(1),
};

export const StructuredFact = z.object({
  ...base,
  kind: z.literal("structured"),
  value: z.unknown(),
  source: SourceRef,
});

export const AgentFact = z.object({
  ...base,
  kind: z.literal("agent"),
  topic: Topic,
  /** A self-contained German statement of the fact. */
  value: z.string().min(1),
  source: SourceRef,
  /** The extract brief this fact came from. */
  brief: z.string(),
});

export const DerivedFact = z.object({
  ...base,
  kind: z.literal("derived"),
  value: z.unknown(),
  derivedFrom: z.array(z.string()).min(1),
  formula: z.string(),
});

export const Fact = z.discriminatedUnion("kind", [StructuredFact, AgentFact, DerivedFact]);
export type StructuredFact = z.infer<typeof StructuredFact>;
export type AgentFact = z.infer<typeof AgentFact>;
export type DerivedFact = z.infer<typeof DerivedFact>;
export type Fact = z.infer<typeof Fact>;

export const StructuredFile = z.object({ programme: z.string(), facts: z.array(StructuredFact) });

/** facts/<p>/agent.json: written by Claude Code. */
export const AgentFile = z.object({
  programme: z.string(),
  /** One entry per extract brief: the brief hash it was done against, or why it was skipped. */
  briefs: z.record(z.string(), z.object({ briefHash: z.string(), skipped: z.string().optional() })),
  facts: z.array(AgentFact),
});
export type AgentFile = z.infer<typeof AgentFile>;

export const DerivedFile = z.object({
  programme: z.string(),
  facts: z.array(DerivedFact),
  conflicts: z.array(z.object({ topic: z.string(), detail: z.string(), facts: z.array(z.string()) })),
});
export type DerivedFile = z.infer<typeof DerivedFile>;

/** The text a fact contributes to lexical checks: value plus excerpt. */
export function factText(f: Fact): string {
  const value = typeof f.value === "string" ? f.value : JSON.stringify(f.value);
  if (f.kind === "derived") return `${f.label} ${value}`;
  return `${f.label} ${value} ${f.source.excerpt}`;
}
