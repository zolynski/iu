import type { Programme } from "../config/programmes.js";
import { glossaryId } from "../fetch/fetch.js";
import { readJson, exists } from "../lib/fs.js";
import { paths } from "../lib/paths.js";
import { DerivedFile, StructuredFile, type DerivedFile as DerivedFileT, type Fact } from "./schema.js";
import { checkFacts, loadAgentFile } from "./check-facts.js";
import { readManifest } from "../fetch/fetch.js";

export interface FactTable {
  programme: Programme;
  facts: Fact[];
  byId: Map<string, Fact>;
  conflicts: DerivedFileT["conflicts"];
  /** Agent facts left out because check:facts rejects them. */
  rejected: string[];
}

/** Agent facts that pass check:facts, with fetchedAt filled in from the manifest. */
function usableAgentFacts(programme: string): { facts: Fact[]; rejected: string[] } {
  const file = loadAgentFile(programme);
  if (!file) return { facts: [], rejected: [] };
  const bad = new Set(checkFacts(programme).issues.map((i) => i.fact).filter((x): x is string => !!x));
  const manifest = readManifest(programme);
  const facts = file.facts
    .filter((f) => !bad.has(f.id))
    .map((f) => ({ ...f, source: { ...f.source, fetchedAt: f.source.fetchedAt || manifest[f.source.file]?.fetchedAt } }));
  return { facts, rejected: [...bad] };
}

export function loadFactTable(p: Programme): FactTable {
  const s = paths.facts(p.id, "structured");
  const d = paths.facts(p.id, "derived");
  if (!exists(s)) throw new Error(`${p.id}: no structured facts. Run: npm run pipeline -- extract`);
  if (!exists(d)) throw new Error(`${p.id}: no derived facts. Run: npm run pipeline -- reconcile`);
  const structured = StructuredFile.parse(readJson(s)).facts;
  const derived = DerivedFile.parse(readJson(d));
  const own = usableAgentFacts(p.id);
  const gl = usableAgentFacts(glossaryId);
  const facts: Fact[] = [...structured, ...own.facts, ...gl.facts, ...derived.facts];
  return {
    programme: p, facts, byId: new Map(facts.map((f) => [f.id, f])),
    conflicts: derived.conflicts, rejected: [...own.rejected, ...gl.rejected],
  };
}
