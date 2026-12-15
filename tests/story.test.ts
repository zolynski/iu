import { describe, expect, it } from "vitest";
import { isVisible, richTextPlain, textAt } from "../src/facts/story.js";
import { pointerOf, resolvePointer } from "../src/lib/json-pointer.js";

describe("isVisible", () => {
  it("shows a section hidden only for English", () => {
    expect(isVisible({ showHideOptions: "hideAnyTrue", conditions: [{ label: "locale", conditionValue: "en" }] })).toBe(true);
  });
  it("hides a section shown only in Austria", () => {
    expect(isVisible({ showHideOptions: "showAllTrue", conditions: [{ label: "userCountry", conditionValue: "AT" }] })).toBe(false);
  });
});

describe("rich text", () => {
  const doc = { type: "doc", content: [
    { type: "paragraph", content: [{ type: "text", text: "Studiere " }, { type: "text", text: "flexibel.", marks: [{ type: "bold" }] }] },
    { type: "bullet_list", content: [{ type: "list_item", content: [{ type: "paragraph", content: [{ type: "text", text: "Online" }] }] }] },
  ] };
  it("flattens paragraphs and lists", () => {
    expect(richTextPlain(doc)).toBe("Studiere flexibel. • Online");
  });
  it("reads text at a pointer", () => {
    expect(textAt({ a: [{ d: doc }] }, "/a/0/d")).toBe("Studiere flexibel. • Online");
  });
});

describe("json pointer", () => {
  it("round-trips escaped tokens", () => {
    const doc = { "a/b": { "c~d": [10, 20] } };
    expect(resolvePointer(doc, pointerOf(["a/b", "c~d", 1]))).toBe(20);
  });
});
