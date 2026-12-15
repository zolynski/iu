import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const paths = {
  sources: (p: string) => path.join(root, "sources", p),
  manifest: (p: string) => path.join(root, "sources", p, "manifest.json"),
  pageHtml: (p: string, key: string) => path.join(root, "sources", p, "pages", `${key}.html`),
  pageJson: (p: string, key: string) => path.join(root, "sources", p, "pages", `${key}.json`),
  pdf: (p: string, name: string) => path.join(root, "sources", p, "pdfs", `${name}.pdf`),
  pdfPages: (p: string, name: string) => path.join(root, "sources", p, "pdfs", `${name}.pages.json`),
  image: (p: string, file: string) => path.join(root, "sources", p, "images", file),
  glossary: () => path.join(root, "sources", "_glossary"),
  facts: (p: string, kind: "structured" | "agent" | "derived") => path.join(root, "facts", p, `${kind}.json`),
  extractBrief: (p: string, section: string) => path.join(root, "work", p, "extract", `${section}.brief.md`),
  extractBriefDir: (p: string) => path.join(root, "work", p, "extract"),
  writeBrief: (p: string, block: string) => path.join(root, "work", p, "write", `${block}.brief.md`),
  writeBriefDir: (p: string) => path.join(root, "work", p, "write"),
  reviewItems: (p: string, block: string) => path.join(root, "work", p, "review", `${block}.items.json`),
  reviewDir: (p: string) => path.join(root, "work", p, "review"),
  draft: (p: string, block: string) => path.join(root, "drafts", p, `${block}.json`),
  verdicts: (p: string, block: string) => path.join(root, "verdicts", p, `${block}.json`),
  report: (p: string) => path.join(root, "out", p, "report.md"),
  out: (...parts: string[]) => path.join(root, "out", ...parts),
  journey: () => path.join(root, "docs", "journey.png"),
  wireframes: () => path.join(root, "docs", "wireframes", "Programme Page Wireframes.html"),
};

export function rel(file: string): string {
  return path.relative(root, file);
}
