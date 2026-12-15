import { describe, expect, it } from "vitest";
import { switchTarget } from "../src/render/testbar.js";
import { variantSpecs } from "../src/structure/1a.js";

describe("switchTarget", () => {
  const all = new Set(["default", "teilzeit", "vergleich-psychologie", "vergleich-soziale-arbeit", "wiederkehrend"]);

  it("keeps the journey when the other programme has it", () => {
    expect(switchTarget("teilzeit", "betriebswirtschaftslehre", "gesundheitsmanagement", all)).toBe("teilzeit");
  });
  it("turns a comparison with the target into a comparison with the programme you came from", () => {
    expect(switchTarget("vergleich-psychologie", "soziale-arbeit", "psychologie", new Set(["default", "vergleich-soziale-arbeit"]))).toBe("vergleich-soziale-arbeit");
  });
  it("falls back to the default page when the journey was not generated there", () => {
    expect(switchTarget("teilzeit", "psychologie", "soziale-arbeit", new Set(["default", "wiederkehrend"]))).toBe("default");
  });
});

describe("variant 1i (application open)", () => {
  it("is the decided stage, with the apply link as its only CTA", () => {
    const decided = variantSpecs([]).filter((v) => v.stage === "decided");
    expect(decided.map((v) => [v.id, v.wireframe, v.cta, v.ctaLabel])).toEqual([["bewerbung-offen", "1i", "bewerben", "fortsetzen"]]);
  });
});
