/** Which blocks a programme needs, with the facts each may use and the hash of its brief. */
import type { FactTable } from "../facts/load.js";
import type { Fact } from "../facts/schema.js";
import { hashValue } from "../lib/hash.js";
import { blockSpecs, type BlockSpec } from "../structure/1a.js";

export const writeRulesVersion = "1";

export interface PlannedBlock {
  spec: BlockSpec;
  facts: Fact[];
  /** Set when the sources don't support the block; it gets no brief. */
  skipped?: string;
  briefHash: string;
}

/** What of a fact the brief hash covers: anything the writer sees. */
function factFingerprint(f: Fact): unknown {
  return f.kind === "derived" ? [f.id, f.value, f.derivedFrom] : [f.id, f.value, f.source.excerpt];
}

export function planBlocks(t: FactTable): PlannedBlock[] {
  return blockSpecs(t).map((spec) => {
    const facts = spec.select(t);
    const skipped = spec.unsupported?.(t, facts) ?? (facts.length === 0 ? "no facts for this block" : undefined);
    const briefHash = hashValue({ block: spec.id, purpose: spec.purpose, length: spec.length, facts: facts.map(factFingerprint), rules: writeRulesVersion });
    return { spec, facts, skipped, briefHash };
  });
}
