/**
 * Page structure 1a ("Facts first") from docs/wireframes, with its personalisation variants 1e–1i.
 * The content model knows nothing about this file (ADR 0005).
 */
import type { Fact, AgentFact } from "../facts/schema.js";
import type { FactTable } from "../facts/load.js";

export interface BlockSpec {
  id: string;
  /** What the block is for, shown in the brief. */
  purpose: string;
  /** Length guidance for the writer. */
  length: string;
  select: (t: FactTable) => Fact[];
  /** If set and it returns a reason, the block is not written and its variant is not generated. */
  unsupported?: (t: FactTable, facts: Fact[]) => string | undefined;
}

const pre = (t: FactTable) => t.programme.prefix;
const agent = (t: FactTable, ...topics: AgentFact["topic"][]) =>
  t.facts.filter((f): f is AgentFact => f.kind === "agent" && f.id.startsWith(`${pre(t)}.`) && topics.includes(f.topic));
const glossary = (t: FactTable) => t.facts.filter((f) => f.id.startsWith("gl."));
const ids = (t: FactTable, re: RegExp) => t.facts.filter((f) => f.id.startsWith(`${pre(t)}.`) && re.test(f.id.slice(pre(t).length + 1)));
const uniq = (fs: Fact[]) => [...new Map(fs.map((f) => [f.id, f])).values()];

function faqItemPointer(f: Fact): string | undefined {
  return (f.value as { itemPointer?: string } | undefined)?.itemPointer;
}

function faqBlocks(t: FactTable): BlockSpec[] {
  return ids(t, /^faq\.\d+$/).map((q, i) => ({
    id: `faq-${i + 1}`,
    purpose: `Antwort auf die häufige Frage "${(q.value as { title: string }).title}". Die Frage selbst wird als Überschrift unverändert übernommen.`,
    length: "1–4 Sätze",
    select: (tt) => {
      const item = faqItemPointer(q);
      return uniq([q, ...tt.facts.filter((f) => f.kind === "agent" && item && f.source.pointer?.startsWith(item)), ...glossary(tt)]);
    },
    unsupported: (_tt, facts) => (facts.some((f) => f.kind === "agent") ? undefined : "no agent facts from this FAQ answer"),
  }));
}

const partTime = (t: FactTable) => ids(t, /^timemodel\.\d+$/).filter((f) => Number((f.value as { months: number }).months) > 36);

export const fixedBlocks: BlockSpec[] = [
  {
    id: "hero-intro",
    purpose: "Kurzbeschreibung im Hero: worum es in diesem Studium geht und für wen es passt.",
    length: "2–3 kurze Sätze",
    select: (t) => uniq([...agent(t, "intro"), ...ids(t, /^(name|degree|ects|semesters)$/)]),
  },
  {
    id: "start",
    purpose: "Kurzangabe für das Feld »Start« in den Eckdaten: wann man beginnen kann.",
    length: "1 Satz, höchstens 10 Wörter",
    select: (t) => uniq([...agent(t, "start")]),
    unsupported: (_t, f) => (f.length ? undefined : "no agent facts about the start"),
  },
  {
    id: "was-du-lernst",
    purpose: "Abschnitt »Was Du lernst«: Inhalte und Schwerpunkte, Praxisanteile, Wahlpflichtbereiche. Die Modultabelle steht separat darunter; zähle keine Module auf.",
    length: "4–6 Sätze",
    select: (t) => uniq([
      ...agent(t, "intro", "content", "practice"),
      ...ids(t, /^mhb\.(?!workload)/), ...ids(t, /^wpf\.[a-z0-9]+$/), ...ids(t, /^(ects|semesters)$/),
      ...ids(t, /^ects\.hours$/), ...glossary(t),
    ]),
  },
  {
    id: "berufsaussichten",
    purpose: "Abschnitt »Berufsaussichten«: Berufsfelder und Rollen; wo vorhanden, staatliche Anerkennung bzw. der Weg zur Approbation.",
    length: "3–5 Sätze",
    select: (t) => uniq([...agent(t, "career", "approbation", "state-recognition"), ...ids(t, /^career\.\d+$/), ...glossary(t)]),
  },
  {
    id: "zulassung",
    purpose: "Abschnitt »Zulassung«: wer sich bewerben kann, und wie Vorleistungen angerechnet werden.",
    length: "3–5 Sätze",
    select: (t) => uniq([...ids(t, /^admission\.\d+$/), ...agent(t, "admission", "recognition"), ...glossary(t)]),
  },
  {
    id: "kosten",
    purpose: "Einleitung zu »Kosten & Förderung«: was die Gebühren umfassen, welche Zusatzkosten anfallen, welche Finanzierung die Quelle nennt. Die Tabelle der Zeitmodelle mit Monatsrate und Gesamtkosten steht separat; wiederhole keine Beträge daraus.",
    length: "2–4 Sätze",
    select: (t) => uniq([...ids(t, /^(fee\.graduation|cost\.\d+)$/), ...agent(t, "costs"), ...glossary(t)]),
  },
  {
    id: "schwerpunkt",
    purpose: "Ein Satz zum inhaltlichen Schwerpunkt, für den neutralen Vergleich mit einem anderen Studiengang (Variante »vergleich«). Kein Werturteil.",
    length: "1 Satz",
    select: (t) => uniq([...agent(t, "intro", "content"), ...ids(t, /^name$/)]),
  },
  {
    id: "teilzeit-hero",
    purpose: "Hero-Zeile der Variante »teilzeit«: ob und wie sich das Studium neben dem Job planen lässt. Nur was die Fakten belegen.",
    length: "1–2 Sätze",
    select: (t) => uniq([...partTime(t), ...agent(t, "flexibility")]),
    unsupported: (t, f) =>
      partTime(t).length === 0 ? "no part-time time model in the source"
        : f.some((x) => x.kind === "agent") ? undefined : "no agent facts about flexibility",
  },
  {
    id: "flexibilitaet",
    purpose: "Abschnitt »Wie flexibel ist das Studium?« der Variante »teilzeit«: Zeitmodelle, Lernaufwand pro Woche, Prüfungen, Wechsel des Zeitmodells.",
    length: "3–5 Sätze",
    select: (t) => uniq([...ids(t, /^timemodel\.\d+$/), ...agent(t, "flexibility"), ...glossary(t)]),
    unsupported: (t, f) =>
      partTime(t).length === 0 ? "no part-time time model in the source"
        : f.some((x) => x.kind === "agent") ? undefined : "no agent facts about flexibility",
  },
];

export function blockSpecs(t: FactTable): BlockSpec[] {
  return [...fixedBlocks, ...faqBlocks(t)];
}

/** UI copy: fixed, human-written, linted for facts instead of cited (ADR 0009). */
export const uiCopy = {
  sections: {
    "was-du-lernst": "Was Du lernst",
    module: "Module pro Semester",
    berufsaussichten: "Berufsaussichten",
    zulassung: "Zulassung",
    zulassungBewerbung: "Zulassung & Bewerbung",
    kosten: "Kosten & Förderung",
    faq: "Häufige Fragen",
    flexibilitaet: "Wie flexibel ist das Studium?",
    vergleich: "Im Vergleich",
    quellen: "Quellen",
  },
  keyFacts: { abschluss: "Abschluss", dauer: "Dauer", ects: "ECTS", modell: "Studienmodell", start: "Start", kosten: "Kosten" },
  cta: { infomaterial: "Infomaterial anfordern", beratung: "Beratungsgespräch buchen", bewerben: "Jetzt bewerben", fortsetzen: "Bewerbung fortsetzen" },
  /** Shorter labels for the sticky bar, where both buttons share one row. */
  ctaShort: { infomaterial: "Infomaterial", beratung: "Beratung", bewerben: "Bewerben", fortsetzen: "Bewerbung fortsetzen" },
  greeting: {
    returning: "Schön, dass Du wieder da bist. Noch Fragen offen?",
    application: "Deine Bewerbung ist noch offen. Mach dort weiter, wo Du aufgehört hast.",
  },
  stand: "Stand",
  table: { semester: "Semester", kurs: "Kurs", zeitmodell: "Zeitmodell", dauer: "Dauer", monat: "pro Monat", gesamt: "gesamt", aufwand: "Lernaufwand", wahl: "zur Wahl" },
  vergleich: { schwerpunkt: "Schwerpunkt", berufe: "Berufe", abschluss: "Abschluss" },
};

export type VariantId = "default" | "teilzeit" | "wiederkehrend" | "bewerbung-offen" | `vergleich-${string}`;

export interface VariantSpec {
  id: VariantId;
  wireframe: string;
  /** Narrative blocks the variant needs beyond the base page. */
  extraBlocks: string[];
  openSection: string;
  /** Which cited CTA target the primary button uses. At stage "decided" it is the apply link and the only button. */
  cta: "infomaterial" | "beratung" | "bewerben";
  /** UI-copy label when it differs from the target's default label. */
  ctaLabel?: keyof typeof uiCopy.cta;
  /** A fixed greeting replaces the written hero line. */
  greeting?: keyof typeof uiCopy.greeting;
  stage: "orient" | "considering" | "decided";
  compareWith?: string;
}

export function variantSpecs(otherProgrammes: string[]): VariantSpec[] {
  return [
    { id: "default", wireframe: "1e", extraBlocks: [], openSection: "was-du-lernst", cta: "infomaterial", stage: "orient" },
    { id: "teilzeit", wireframe: "1f", extraBlocks: ["teilzeit-hero", "flexibilitaet"], openSection: "flexibilitaet", cta: "infomaterial", stage: "orient" },
    ...otherProgrammes.map((o): VariantSpec => ({
      id: `vergleich-${o}`, wireframe: "1g", extraBlocks: ["schwerpunkt"], openSection: "vergleich", cta: "infomaterial", stage: "orient", compareWith: o,
    })),
    { id: "wiederkehrend", wireframe: "1h", extraBlocks: [], openSection: "zulassung", cta: "beratung", greeting: "returning", stage: "considering" },
    { id: "bewerbung-offen", wireframe: "1i", extraBlocks: [], openSection: "zulassung", cta: "bewerben", ctaLabel: "fortsetzen", greeting: "application", stage: "decided" },
  ];
}

/** Blocks every page needs. */
export const baseBlocks = ["hero-intro", "start", "was-du-lernst", "berufsaussichten", "zulassung", "kosten"];
