/** Reading the Storyblok story inside an iu.de page: visibility, rich text, prose units. */
import type { PageData } from "../fetch/page-data.js";
import { pointerOf, resolvePointer } from "../lib/json-pointer.js";
import { normalise } from "../lib/text.js";

type Node = Record<string, unknown>;
const isObj = (x: unknown): x is Node => !!x && typeof x === "object" && !Array.isArray(x);

/** The visitor context the generated pages stand for. */
const context: Record<string, string> = { locale: "de", userCountry: "DE" };

export function isVisible(node: Node): boolean {
  const conditions = Array.isArray(node.conditions) ? (node.conditions as Node[]) : [];
  if (conditions.length === 0) return true;
  const results = conditions.map((c) => context[String(c.label)] === String(c.conditionValue));
  switch (node.showHideOptions) {
    case "hideAnyTrue": return !results.some(Boolean);
    case "hideAllTrue": return !results.every(Boolean);
    case "showAnyTrue": return results.some(Boolean);
    case "showAllTrue": return results.every(Boolean);
    default: return true;
  }
}

function isDoc(x: unknown): x is Node {
  return isObj(x) && x.type === "doc";
}

/** Plain text of a Storyblok rich-text document. */
export function richTextPlain(doc: unknown): string {
  const parts: string[] = [];
  const walk = (n: unknown, inList: boolean) => {
    if (Array.isArray(n)) return n.forEach((x) => walk(x, inList));
    if (!isObj(n)) return;
    if (n.type === "text" && typeof n.text === "string") parts.push(n.text);
    else if (n.type === "hard_break") parts.push("\n");
    if (n.type === "list_item") parts.push("\n• ");
    walk(n.content, inList || n.type === "bullet_list" || n.type === "ordered_list");
    if (n.type === "paragraph" || n.type === "heading") parts.push("\n");
  };
  walk(doc, false);
  return normalise(parts.join(""));
}

/** The text at a pointer, as the checks see it: strings as-is, rich text flattened. */
export function textAt(data: unknown, pointer: string): string | undefined {
  const v = resolvePointer(data, pointer);
  if (typeof v === "string") return normalise(v);
  if (isDoc(v)) return richTextPlain(v);
  return undefined;
}

export interface ProseUnit {
  pointer: string;
  text: string;
}

export interface ProseSection {
  /** Stable id, used as the extract brief name. */
  id: string;
  title: string;
  units: ProseUnit[];
}

/** Stories that are forms, logo clouds, lead forms, templates or third-party quotes: no programme facts. */
const excludedStory = /Logo|Leadform|Finanzierungscheck|Callback|Pricing Headline|Testimonial|Hero Logos|Facts - Default/i;

function collectUnits(node: unknown, tokens: (string | number)[], data: PageData, out: ProseUnit[], seen: Set<string>): void {
  if (Array.isArray(node)) {
    node.forEach((x, i) => collectUnits(x, [...tokens, i], data, out, seen));
    return;
  }
  if (!isObj(node)) return;
  if (!isVisible(node)) return;
  const component = node.component;
  if (component === "form" || component === "button" || component === "card") return;

  if (component === "relation-block" && typeof node.relation === "string") {
    const stories = data.props.storiesByUuid as Record<string, Node> | undefined;
    const story = stories?.[node.relation];
    if (!story || seen.has(node.relation)) return;
    if (excludedStory.test(String(story.name ?? ""))) return;
    seen.add(node.relation);
    collectUnits(story.content, ["props", "storiesByUuid", node.relation, "content"], data, out, seen);
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    if (key === "conditions" || key === "formLegalText") continue;
    const t = [...tokens, key];
    if (isDoc(value)) {
      const text = richTextPlain(value);
      if (text && !text.includes("{{")) out.push({ pointer: pointerOf(t), text });
      continue;
    }
    if ((key === "title" && component === "accordion-item") || (key === "headline" && typeof value === "string")) {
      const text = normalise(String(value));
      if (text && !text.includes("{{")) out.push({ pointer: pointerOf(t), text });
      continue;
    }
    if (typeof value === "object") collectUnits(value, t, data, out, seen);
  }
}

function slug(s: string): string {
  return normalise(s)
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/** Visible prose of a page, grouped by top-level body section. */
export function proseSections(data: PageData): ProseSection[] {
  const page = data.props.page as Node;
  const body = (page.content as Node).body as Node[];
  const seen = new Set<string>();
  const sections: ProseSection[] = [];
  body.forEach((section, i) => {
    if (!isVisible(section)) return;
    const units: ProseUnit[] = [];
    collectUnits(section, ["props", "page", "content", "body", i], data, units, seen);
    if (units.length === 0) return;
    const nav = typeof section.pageNavigationTitle === "string" ? section.pageNavigationTitle : "";
    const title = nav || units[0]!.text.slice(0, 60);
    sections.push({ id: `s${String(i).padStart(2, "0")}-${slug(title) || "abschnitt"}`, title, units });
  });
  return sections;
}
