import { describe, expect, it } from "vitest";
import { checkSentence } from "../src/checks/check-copy.js";
import type { Fact } from "../src/facts/schema.js";

const src = { url: "https://www.iu.de/x/", file: "sources/x/pages/fernstudium.json", pointer: "/props/x", excerpt: "" };
const fee: Fact = { id: "psy.fee.36", kind: "structured", label: "Gebühr Vollzeit", value: { months: 36, monthlyRate: 399, currency: "EUR" }, source: src };
const approbation: Fact = {
  id: "psy.txt.approbation", kind: "agent", topic: "approbation", brief: "s08", label: "Approbation",
  value: "Für die Approbation braucht es ein Masterstudium Psychotherapie.",
  source: { ...src, excerpt: "Die Approbation erfordert einen Master in Psychotherapie." },
};

describe("checkSentence", () => {
  it("accepts numbers that are in the cited facts", () => {
    expect(checkSentence("In Vollzeit zahlst Du 399 € im Monat über 36 Monate.", [fee])).toEqual([]);
  });
  it("rejects a number that is not cited", () => {
    expect(checkSentence("Du zahlst 379 € im Monat.", [fee])).toContain("number 379 is not in the cited facts");
  });
  it("rejects a sensitive claim no cited fact states", () => {
    expect(checkSentence("Der Abschluss führt zur Approbation.", [fee]).some((p) => p.includes("Approbation"))).toBe(true);
    expect(checkSentence("Für die Approbation brauchst Du danach einen Master.", [approbation]).some((p) => p.includes("Approbation"))).toBe(false);
  });
  it("rejects formal address and lowercase du", () => {
    expect(checkSentence("Sie lernen online.", [fee]).some((p) => p.includes("formal address"))).toBe(true);
    expect(checkSentence("Hier lernst du online.", [fee]).some((p) => p.includes("capitalise"))).toBe(true);
  });
});
