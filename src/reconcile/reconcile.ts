/** reconcile: derived facts and cross-source checks (ADR 0003, ADR 0007). */
import type { Programme } from "../config/programmes.js";
import type { PageData } from "../fetch/page-data.js";
import { readJson, writeJson, exists } from "../lib/fs.js";
import { paths } from "../lib/paths.js";
import { normalise } from "../lib/text.js";
import { StructuredFile, type DerivedFact, type DerivedFile, type StructuredFact } from "../facts/schema.js";

type Node = Record<string, unknown>;

export function loadStructured(p: Programme): StructuredFact[] {
  const file = paths.facts(p.id, "structured");
  if (!exists(file)) throw new Error(`${p.id}: no structured facts. Run: npm run pipeline -- extract`);
  return StructuredFile.parse(readJson(file)).facts;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function reconcile(p: Programme): DerivedFile {
  const facts = loadStructured(p);
  const byId = new Map(facts.map((f) => [f.id, f]));
  const derived: DerivedFact[] = [];
  const conflicts: DerivedFile["conflicts"] = [];
  const pre = p.prefix;
  const graduation = byId.get(`${pre}.fee.graduation`);
  const gradAmount = (graduation?.value as { amount?: number } | undefined)?.amount ?? 0;

  // Total cost per time model, and a check of the formula against the page's discounted rate.
  const primary = readJson<PageData>(paths.pageJson(p.id, p.primary.key));
  const tiers = ((primary.props.productData as Node).pricing ?? []) as Node[];
  for (const t of tiers) {
    const months = Number(t.duration);
    const fee = byId.get(`${pre}.fee.${months}`);
    if (!fee) continue;
    const rate = Number(t.monthlyRate);
    const total = rate * months + gradAmount;
    derived.push({
      id: `${pre}.fee.total.${months}`, kind: "derived", label: `Gesamtkosten Zeitmodell ${String(t.timeModelTitle)}`,
      value: { amount: total, currency: "EUR", months },
      derivedFrom: graduation ? [fee.id, graduation.id] : [fee.id],
      formula: graduation ? "monthlyRate × months + graduationFee" : "monthlyRate × months",
    });
    const discount = ((t.discounts ?? []) as Node[]).find((d) => d.key === "voucherDiscount" && d.type === "fixed");
    const discounted = Number(t.monthlyRateDiscounted);
    if (discount && Number.isFinite(discounted)) {
      const expected = round2((total - Number(discount.value)) / months);
      if (Math.abs(expected - discounted) > 0.01) {
        conflicts.push({
          topic: "fee-formula",
          detail: `Zeitmodell ${months} Monate: (${rate} × ${months} + ${gradAmount} − ${String(discount.value)}) / ${months} = ${expected}, page says ${discounted}. Total cost formula not confirmed.`,
          facts: [fee.id],
        });
      }
    } else {
      conflicts.push({ topic: "fee-formula", detail: `Zeitmodell ${months} Monate: no discounted rate to confirm the total-cost formula against.`, facts: [fee.id] });
    }
  }

  // ECTS explained from the Modulhandbuch: hours per ECTS credit.
  const wl = byId.get(`${pre}.mhb.workload`);
  if (wl) {
    const v = wl.value as { ects: number; hours: number };
    derived.push({
      id: `${pre}.ects.hours`, kind: "derived", label: "Arbeitsstunden je ECTS-Punkt",
      value: { hoursPerEcts: v.hours / v.ects }, derivedFrom: [wl.id], formula: "hours / ects",
    });
  }

  // Curriculum: page JSON vs Studienablaufplan.
  const sapFile = paths.pdfPages(p.id, "studienablaufplan");
  if (exists(sapFile)) {
    const sap = normalise(readJson<{ pages: string[] }>(sapFile).pages.join(" ")).toLowerCase();
    for (const f of facts) {
      if (!/\.sem\d+\.c\d+$/.test(f.id)) continue;
      const v = f.value as { title: string; ects: number };
      if (/^Wahlpflichtmodul/i.test(v.title) || /^Bachelorarbeit/i.test(v.title)) continue;
      const title = normalise(v.title).toLowerCase();
      // Titles only: the PDF's table layout does not survive text extraction, so ECTS columns can't be matched.
      if (!sap.includes(title)) {
        conflicts.push({ topic: "curriculum", detail: `"${v.title}" (${v.ects} ECTS) is on the page but not found verbatim in the Studienablaufplan.`, facts: [f.id] });
      }
    }
  } else {
    conflicts.push({ topic: "curriculum", detail: "No Studienablaufplan: curriculum not cross-checked.", facts: [] });
  }

  // Study models: degree consistent across models.
  const models = facts.filter((f) => f.id.startsWith(`${pre}.model.`));
  const degrees = new Set(models.map((m) => (m.value as { degree?: string }).degree));
  if (degrees.size > 1) conflicts.push({ topic: "models", detail: `Study models disagree on the degree: ${[...degrees].join(", ")}`, facts: models.map((m) => m.id) });

  const file: DerivedFile = { programme: p.id, facts: derived, conflicts };
  writeJson(paths.facts(p.id, "derived"), file);
  return file;
}
