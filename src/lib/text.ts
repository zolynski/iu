/** Text normalisation and token extraction shared by every check. */

export function normalise(s: string): string {
  return s
    .normalize("NFC")
    .replace(/&nbsp;| /g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#34;|&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/­/g, "") // soft hyphen
    .replace(/[‐‑‒–—]/g, "-")
    .replace(/[„“”«»]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/-\s*\n\s*(?=[a-zäöü])/g, "") // hyphenated line break in PDFs
    .replace(/\s+/g, " ")
    .trim();
}

export function htmlToText(html: string): string {
  return normalise(
    html
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<\/(p|li|ul|ol|h\d)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  );
}

const numberWords: Record<string, string> = {
  zwei: "2", drei: "3", vier: "4", "fünf": "5", sechs: "6", sieben: "7", acht: "8",
  neun: "9", zehn: "10", elf: "11", "zwölf": "12", zwanzig: "20", dreißig: "30", vierzig: "40",
};

/** Numbers in a text, normalised: 1.444 → 1444, 378,31 → 378.31, "sechs" → 6. */
export function numbers(s: string): string[] {
  const out = new Set<string>();
  // Dates become their parts: 17.12.2026 → 17, 12, 2026.
  const t = normalise(s).replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/g, "$1 $2 $3");
  for (const m of t.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g)) {
    let n = m[0];
    if (/^\d{1,3}(\.\d{3})+/.test(n)) n = n.replace(/\./g, "");
    out.add(String(Number(n.replace(",", "."))));
  }
  for (const w of t.toLowerCase().split(/[^a-zäöüß]+/)) {
    const d = numberWords[w];
    if (d) out.add(d);
  }
  return [...out];
}

/** Acronyms and degree abbreviations: ZFU, ECTS, B.Sc., IU. The only names a lexical check can see. */
export function acronyms(s: string): string[] {
  const out = new Set<string>();
  const t = normalise(s);
  for (const m of t.matchAll(/\b(?:[A-ZÄÖÜ]{2,}[a-z]?|[A-Z]\.[A-Za-z]{1,3}\.)/g)) out.add(m[0]);
  return [...out];
}
