/** What a programme can render: a block is ready when check:copy passes and every sentence is reviewed as supported. */
import type { Programme } from "../config/programmes.js";
import { loadFactTable, type FactTable } from "../facts/load.js";
import { planBlocks, type PlannedBlock } from "../brief/plan.js";
import { checkCopy, type CopyCheck } from "../checks/check-copy.js";
import { checkSupport, type SupportCheck } from "../review/review.js";
import type { Draft } from "../checks/draft.js";

export interface BlockStatus {
  block: PlannedBlock;
  copy: CopyCheck;
  support: SupportCheck;
  ready: boolean;
}

export interface Readiness {
  table: FactTable;
  blocks: Map<string, BlockStatus>;
  draft: (id: string) => Draft | undefined;
  /** "ready", "skipped: <reason>" or "not ready: <state>". */
  describe: (id: string) => string;
}

export function readiness(p: Programme): Readiness {
  const table = loadFactTable(p);
  const blocks = new Map<string, BlockStatus>();
  for (const b of planBlocks(table)) {
    const copy = checkCopy(table, b, p.id);
    const support = checkSupport(table, b);
    blocks.set(b.spec.id, { block: b, copy, support, ready: !b.skipped && copy.state === "passing" && support.state === "supported" });
  }
  return {
    table, blocks,
    draft: (id) => (blocks.get(id)?.ready ? blocks.get(id)!.copy.draft : undefined),
    describe: (id) => {
      const s = blocks.get(id);
      if (!s) return "unknown block";
      if (s.block.skipped) return `skipped: ${s.block.skipped}`;
      if (s.ready) return "ready";
      return s.copy.state !== "passing" ? `not ready: copy ${s.copy.state}` : `not ready: review ${s.support.state}`;
    },
  };
}
