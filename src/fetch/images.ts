import type { PageData } from "./page-data.js";
import { pointerOf } from "../lib/json-pointer.js";

export interface ImageRef {
  role: "hero" | "career";
  file: string;
  url: string;
  alt: string;
  /** Pointer to the image object in the page JSON. */
  pointer: string;
  aiGenerated: boolean;
}

type Node = Record<string, unknown>;

function imageRef(role: ImageRef["role"], img: Node, tokens: (string | number)[]): ImageRef {
  const url = String(img.filename);
  const ext = (url.match(/\.(webp|jpe?g|png|avif)$/i)?.[1] ?? "jpg").toLowerCase();
  const meta = [img.alt, img.title, img.copyright, img.source, img.name].filter((x) => typeof x === "string").join(" ");
  return {
    role, url, file: `${role}.${ext}`, alt: typeof img.alt === "string" ? img.alt : "",
    pointer: pointerOf(tokens), aiGenerated: /AI[- ]generated|KI[- ]generiert/i.test(meta),
  };
}

function findImage(node: unknown, tokens: (string | number)[], test: (url: string) => boolean): { img: Node; tokens: (string | number)[] } | undefined {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const r = findImage(node[i], [...tokens, i], test);
      if (r) return r;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  const n = node as Node;
  if (typeof n.filename === "string" && /^https?:/.test(n.filename) && test(n.filename)) return { img: n, tokens };
  for (const [k, v] of Object.entries(n)) {
    const r = findImage(v, [...tokens, k], test);
    if (r) return r;
  }
  return undefined;
}

/** The images the page structure shows: the hero illustration and the career photo. */
export function selectImages(page: PageData): ImageRef[] {
  const content = (page.props.page as Node).content as Node;
  const out: ImageRef[] = [];
  const hero = findImage(content.header, ["props", "page", "content", "header"], () => true);
  if (hero) out.push(imageRef("hero", hero.img, hero.tokens));
  const career = findImage(content.body, ["props", "page", "content", "body"], (u) => /karriere/i.test(decodeURIComponent(u)));
  if (career) out.push(imageRef("career", career.img, career.tokens));
  return out;
}
