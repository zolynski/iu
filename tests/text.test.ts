import { describe, expect, it } from "vitest";
import { acronyms, htmlToText, normalise, numbers } from "../src/lib/text.js";

describe("numbers", () => {
  it("normalises German thousands and decimals", () => {
    expect(numbers("1.444 € und 378,31 €").sort()).toEqual(["1444", "378.31"].sort());
  });
  it("splits dates into parts", () => {
    expect(numbers("bis 17.12.2026").sort()).toEqual(["12", "17", "2026"].sort());
  });
  it("reads number words", () => {
    expect(numbers("in sechs Semestern")).toEqual(["6"]);
  });
  it("matches JSON numbers in fact values", () => {
    expect(numbers(JSON.stringify({ monthlyRate: 399, amount: 15063 })).sort()).toEqual(["15063", "399"].sort());
  });
});

describe("acronyms", () => {
  it("finds acronyms and degree abbreviations", () => {
    expect(acronyms("Der B.Sc. ist ZFU-zugelassen, 180 ECTS").sort()).toEqual(["B.Sc.", "ECTS", "ZFU"].sort());
  });
});

describe("normalise", () => {
  it("removes soft hyphens and collapses whitespace", () => {
    expect(normalise("Psycho­logie  \n studieren")).toBe("Psychologie studieren");
  });
  it("joins hyphenated PDF line breaks", () => {
    expect(normalise("psychologisch-\nberufsbezogen")).toBe("psychologischberufsbezogen");
  });
});

describe("htmlToText", () => {
  it("turns list items into bullets", () => {
    expect(htmlToText("<ul><li><p>Ca. 40 Stunden</p></li><li><p>Schnell</p></li></ul>")).toBe("• Ca. 40 Stunden • Schnell");
  });
});
