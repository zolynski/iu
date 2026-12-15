import { extractText, getDocumentProxy } from "unpdf";

/** Text per page, 1-based page n at index n-1. */
export async function pdfPageTexts(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  return text.map((t) => t.replace(/[ \t]+\n/g, "\n").trim());
}
