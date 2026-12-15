import { describe, expect, it } from "vitest";
import { checkFact } from "../src/facts/check-facts.js";
import { extractBriefs } from "../src/facts/agent-briefs.js";
import type { AgentFact } from "../src/facts/schema.js";

// Runs against the committed Psychologie snapshot.
const briefs = new Map(extractBriefs("psychologie").map((b) => [b.id, b]));
const brief = [...briefs.values()][0]!;
const unit = brief.units[0]!;
const words = unit.text.split(" ").slice(0, 8).join(" ");

const fact = (excerpt: string, value = "Ein Fakt."): AgentFact => ({
  id: "psy.txt.test", kind: "agent", topic: "intro", label: "Test", value, brief: brief.id,
  source: { url: brief.url, file: brief.file, pointer: unit.pointer, excerpt },
});

describe("checkFact", () => {
  it("accepts an excerpt copied from the unit", () => {
    expect(checkFact(fact(words), briefs, "psy")).toEqual([]);
  });
  it("rejects an excerpt that is not in the unit", () => {
    expect(checkFact(fact("Das steht so nirgends."), briefs, "psy")[0]).toMatch(/not found verbatim/);
  });
  it("rejects a number in the value that the excerpt lacks", () => {
    expect(checkFact(fact(words, "Es dauert 99 Monate."), briefs, "psy")).toContain("number 99 in value is not in the excerpt");
  });
  it("rejects a wrong id prefix", () => {
    expect(checkFact({ ...fact(words), id: "bwl.txt.x" }, briefs, "psy")[0]).toMatch(/must start with/);
  });
});
