/** render: facts + reviewed drafts + structure 1a → static HTML, content.json, report (step 8). */
import fs from "node:fs";
import path from "node:path";
import { programmes, type Programme } from "../config/programmes.js";
import type { Fact } from "../facts/schema.js";
import type { Sentence } from "../checks/draft.js";
import { lintUiCopy } from "../checks/ui-copy.js";
import { writeFile, writeJson } from "../lib/fs.js";
import { paths, root } from "../lib/paths.js";
import { baseBlocks, uiCopy, variantSpecs, type VariantSpec } from "../structure/1a.js";
import { readiness, type Readiness } from "./readiness.js";
import { css, js, testCss } from "./style.js";
import { fileOf, testBar, type ProgrammeNav } from "./testbar.js";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const euro = (n: number) => `${n.toLocaleString("de-DE", { maximumFractionDigits: 2 })} €`;
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }) : "");

type V<T> = T & Record<string, unknown>;

class Page {
  claims: { n: number; facts: Fact[] }[] = [];
  constructor(private r: Readiness, private others: Map<string, Readiness>, private review = true) {}

  fact(id: string): Fact {
    const f = this.r.table.byId.get(id) ?? [...this.others.values()].map((o) => o.table.byId.get(id)).find(Boolean);
    if (!f) throw new Error(`render: unknown fact ${id}`);
    return f;
  }
  has(id: string): boolean { return this.r.table.byId.has(id); }
  val<T>(id: string): V<T> { return this.fact(id).value as V<T>; }

  claim(ids: string[]): number {
    const n = this.claims.length + 1;
    this.claims.push({ n, facts: ids.map((id) => this.fact(id)) });
    return n;
  }
  mark(n: number): string { return this.review ? `<sup class="mark" data-claim="${n}">${n}</sup>` : ""; }
  cited(html: string, ids: string[], tag = "span"): string {
    const n = this.claim(ids);
    return `<${tag} class="claim" data-claim="${n}">${html}${this.mark(n)}</${tag}>`;
  }
  sentence(s: Sentence): string { return this.cited(esc(s.text), s.facts); }
  para(block: string, from?: Readiness): string {
    const d = (from ?? this.r).draft(block);
    return d ? `<p>${d.sentences.map((s) => this.sentence(s)).join(" ")}</p>` : "";
  }

  sourceHtml(f: Fact): string {
    const value = typeof f.value === "string" ? f.value : JSON.stringify(f.value);
    if (f.kind === "derived") {
      return `<div class="src"><b>${esc(f.label)}</b>${esc(value)}<br>Berechnet: ${esc(f.formula)} aus <code>${f.derivedFrom.map(esc).join(", ")}</code></div>`;
    }
    const where = f.source.page ? `Seite ${f.source.page}` : `<code>${esc(f.source.pointer ?? "")}</code>`;
    const quote = f.kind === "agent" ? `<q>${esc(f.source.excerpt)}</q>` : "";
    return `<div class="src"><b>${esc(f.label)}</b>${f.kind === "agent" ? esc(value) : ""}${quote}<a href="${esc(f.source.url)}">${esc(f.source.url)}</a><br><code>${esc(f.source.file)}</code> · ${where} · abgerufen ${date(f.source.fetchedAt)}</div>`;
  }
  rail(): string {
    return this.claims.map((c) => `<div class="entry" id="src-${c.n}"><b>[${c.n}]</b>${c.facts.map((f) => this.sourceHtml(f)).join("")}</div>`).join("\n");
  }
}

function tierMonths(page: Page, t: Readiness, partTime: boolean): number | undefined {
  const months = t.table.facts.filter((f) => /\.fee\.\d+$/.test(f.id)).map((f) => (f.value as { months: number }).months).sort((a, b) => a - b);
  return partTime ? months.find((m) => m > 36) : months[0];
}

function keyFacts(page: Page, r: Readiness, v: VariantSpec): string {
  const pre = r.table.programme.prefix;
  const deg = page.val<{ name: string; abbreviation: string }>(`${pre}.degree`);
  const items: { label: string; html: string; em?: boolean }[] = [];
  items.push({ label: uiCopy.keyFacts.abschluss, html: page.cited(esc(`${deg.name} (${deg.abbreviation})`), [`${pre}.degree`]) });
  const teil = v.id === "teilzeit" ? tierMonths(page, r, true) : undefined;
  if (teil) {
    items.push({ label: uiCopy.keyFacts.dauer, em: true, html: page.cited(esc(`${String(page.val<{ timeModel: string }>(`${pre}.timemodel.${teil}`).timeModel)}: ${teil} Monate`), [`${pre}.timemodel.${teil}`]) });
  } else {
    const tm = page.val<number[]>(`${pre}.timemodels`) as unknown as number[];
    items.push({ label: uiCopy.keyFacts.dauer, html: page.cited(esc(`${page.val<number>(`${pre}.semesters`)} Semester · ${tm.join(", ")} Monate`), [`${pre}.semesters`, `${pre}.timemodels`]) });
  }
  items.push({ label: uiCopy.keyFacts.ects, html: page.cited(esc(`${page.val<number>(`${pre}.ects`)} ECTS`), [`${pre}.ects`]) });
  const models = r.table.facts.filter((f) => f.id.startsWith(`${pre}.model.`));
  const primary = models.find((m) => m.id === `${pre}.model.${r.table.programme.primary.key}`)!;
  const others = models.filter((m) => m !== primary).map((m) => (m.value as { label: string }).label);
  items.push({ label: uiCopy.keyFacts.modell, html: page.cited(esc((primary.value as { label: string }).label + (others.length ? ` · auch ${others.join(", ")}` : "")), models.map((m) => m.id)) });
  const start = r.draft("start");
  if (start) items.push({ label: uiCopy.keyFacts.start, html: start.sentences.map((s) => page.sentence(s)).join(" ") });
  const m = teil ?? tierMonths(page, r, false);
  if (m !== undefined) {
    const fee = page.val<{ monthlyRate: number }>(`${pre}.fee.${m}`);
    const total = page.val<{ amount: number }>(`${pre}.fee.total.${m}`);
    items.push({ label: uiCopy.keyFacts.kosten, em: !!teil, html: page.cited(esc(`${euro(fee.monthlyRate)}/Monat · gesamt ${euro(total.amount)} · ${m} Monate`), [`${pre}.fee.${m}`, `${pre}.fee.total.${m}`]) });
  }
  return `<dl class="facts">${items.map((i) => `<div${i.em ? ' class="em"' : ""}><dt>${esc(i.label)}</dt><dd>${i.html}</dd></div>`).join("")}</dl>`;
}

function modulesTable(page: Page, r: Readiness): string {
  const pre = r.table.programme.prefix;
  const courses = r.table.facts.filter((f) => new RegExp(`^${pre}\\.sem\\d+\\.c\\d+$`).test(f.id));
  const bySem = new Map<number, Fact[]>();
  for (const c of courses) {
    const s = (c.value as { semester: number }).semester;
    bySem.set(s, [...(bySem.get(s) ?? []), c]);
  }
  const rows = [...bySem.entries()].sort((a, b) => a[0] - b[0]).map(([s, cs]) =>
    `<tr><th colspan="2">${s}. ${esc(uiCopy.table.semester)}</th></tr>` +
    cs.map((c) => { const v = c.value as { title: string; ects: number }; return `<tr><td>${page.cited(esc(v.title), [c.id])}</td><td class="num">${v.ects} ECTS</td></tr>`; }).join(""));
  const groups = r.table.facts.filter((f) => new RegExp(`^${pre}\\.wpf\\.[a-z0-9]+$`).test(f.id)).map((g) => {
    const items = r.table.facts.filter((f) => f.id.startsWith(`${g.id}.c`));
    return `<details><summary>${page.cited(esc(String(g.value)), [g.id])}</summary><div><table>${items.map((c) => { const v = c.value as { title: string; ects: number }; return `<tr><td>${page.cited(esc(v.title), [c.id])}</td><td class="num">${v.ects} ECTS</td></tr>`; }).join("")}</table></div></details>`;
  });
  return `<table>${rows.join("")}</table>${groups.join("")}`;
}

function feesTable(page: Page, r: Readiness): string {
  const pre = r.table.programme.prefix;
  const tiers = r.table.facts.filter((f) => new RegExp(`^${pre}\\.fee\\.\\d+$`).test(f.id)).sort((a, b) => (a.value as { months: number }).months - (b.value as { months: number }).months);
  const rows = tiers.map((t) => {
    const v = t.value as { timeModel: string; months: number; monthlyRate: number };
    const total = page.val<{ amount: number }>(`${pre}.fee.total.${v.months}`);
    const tm = page.has(`${pre}.timemodel.${v.months}`) ? page.val<{ bullets: string[] }>(`${pre}.timemodel.${v.months}`) : undefined;
    const effort = tm?.bullets.find((b) => /Stunden/.test(b));
    return `<tr><td>${esc(v.timeModel)}</td><td class="num">${v.months} Monate</td><td class="num">${page.cited(esc(euro(v.monthlyRate)), [t.id])}</td><td class="num">${page.cited(esc(euro(total.amount)), [`${pre}.fee.total.${v.months}`])}</td><td>${effort ? page.cited(esc(effort), [`${pre}.timemodel.${v.months}`]) : ""}</td></tr>`;
  });
  const u = uiCopy.table;
  return `<table><tr><th>${u.zeitmodell}</th><th>${u.dauer}</th><th>${u.monat}</th><th>${u.gesamt}</th><th>${u.aufwand}</th></tr>${rows.join("")}</table>`;
}

function faqSection(page: Page, r: Readiness): string {
  const pre = r.table.programme.prefix;
  const items = [...r.blocks.keys()].filter((b) => /^faq-\d+$/.test(b) && r.draft(b)).map((b) => {
    const n = b.slice(4);
    const q = page.val<{ title: string }>(`${pre}.faq.${n}`);
    return `<h3>${page.cited(esc(q.title), [`${pre}.faq.${n}`])}</h3>${page.para(b)}`;
  });
  return items.join("");
}

function section(id: string, title: string, inner: string, open: boolean, changed = false): string {
  if (!inner.trim()) return "";
  return `<details id="${id}"${open ? " open" : ""}${changed ? " data-changed" : ""}><summary>${esc(title)}</summary><div>${inner}</div></details>`;
}

function compareSection(page: Page, r: Readiness, other: Readiness): string {
  const row = (label: string, a: string, b: string) => `<tr><th>${esc(label)}</th><td>${a}</td><td>${b}</td></tr>`;
  const careers = (x: Readiness) => x.table.facts.filter((f) => new RegExp(`^${x.table.programme.prefix}\\.career\\.\\d+$`).test(f.id))
    .map((f) => page.cited(esc((f.value as { title: string }).title), [f.id])).join("<br>");
  const degree = (x: Readiness) => { const id = `${x.table.programme.prefix}.degree`; const d = page.val<{ abbreviation: string }>(id); return page.cited(esc(d.abbreviation), [id]); };
  const v = uiCopy.vergleich;
  return `<section class="compare" id="vergleich"><h2>${esc(r.table.programme.name)} · ${esc(other.table.programme.name)}</h2><table>
<tr><th></th><th>${esc(r.table.programme.name)}</th><th>${esc(other.table.programme.name)}</th></tr>
${row(v.schwerpunkt, page.para("schwerpunkt"), page.para("schwerpunkt", other))}
${row(v.berufe, careers(r), careers(other))}
${row(v.abschluss, degree(r), degree(other))}
</table></section>`;
}

/** "test": test bar, review mode and change markers. "standalone": the page as a visitor would get it, none of those. */
type Mode = "test" | "standalone";

function renderVariant(r: Readiness, v: VariantSpec, others: Map<string, Readiness>, nav: ProgrammeNav[], mode: Mode = "test"): { html: string; claims: number } {
  const test = mode === "test";
  const page = new Page(r, others, test);
  const p = r.table.programme;
  const pre = p.prefix;
  const deg = page.val<{ abbreviation: string }>(`${pre}.degree`);
  const hero = r.table.byId.get(`${pre}.image.hero`);
  const heroV = hero?.value as { file: string; alt: string; aiGenerated: boolean } | undefined;
  const cta = page.val<{ url: string }>(`${pre}.cta.${v.cta}`);
  const ctaKey = v.ctaLabel ?? v.cta;
  const ctaLabel = uiCopy.cta[ctaKey];
  const decided = v.stage === "decided";

  let lead = "";
  if (v.id === "teilzeit") lead = page.para("teilzeit-hero");
  else if (v.greeting) lead = `<p>${esc(uiCopy.greeting[v.greeting])}</p>`;
  else lead = page.para("hero-intro");

  const def = variantSpecs([]).find((x) => x.id === "default")!;
  const leadChanged = v.id === "teilzeit" || !!v.greeting;
  const sectionChanged = v.openSection !== def.openSection;
  const ctaChanged = v.cta !== def.cta || ctaKey !== def.cta;
  const factsChanged = v.id === "teilzeit";
  const changed = [leadChanged && "hero line", factsChanged && "key facts", v.compareWith && "comparison", sectionChanged && !v.compareWith && "open section", ctaChanged && "CTA", decided && "apply button (now the only CTA)"].filter((x): x is string => !!x);
  const mark = (on: boolean) => (on && test ? ` data-changed` : "");

  const compare = v.compareWith ? `<div data-changed>${compareSection(page, r, others.get(v.compareWith)!)}</div>` : "";
  const sec = (id: string, title: string, inner: string, open: boolean) => section(id, title, inner, open, open && sectionChanged);
  const career = r.table.byId.get(`${pre}.image.career`);
  const careerV = career?.value as { file: string; alt: string } | undefined;
  const s = uiCopy.sections;
  const sections = [
    v.id === "teilzeit" ? sec("flexibilitaet", s.flexibilitaet, page.para("flexibilitaet"), v.openSection === "flexibilitaet") : "",
    sec("was-du-lernst", s["was-du-lernst"], page.para("was-du-lernst"), v.openSection === "was-du-lernst"),
    sec("module", s.module, modulesTable(page, r), false),
    sec("berufsaussichten", s.berufsaussichten,
      (careerV ? `<figure><img src="assets/${path.basename(careerV.file)}" alt="${esc(careerV.alt)}"></figure>` : "") + page.para("berufsaussichten"), false),
    sec("zulassung", v.openSection === "zulassung" ? s.zulassungBewerbung : s.zulassung, page.para("zulassung"), v.openSection === "zulassung"),
    sec("kosten", s.kosten, page.para("kosten") + feesTable(page, r), false),
    sec("faq", s.faq, faqSection(page, r), false),
  ].join("\n");

  const ctaHtml = `<a class="cta" href="${esc(cta.url)}">${esc(ctaLabel)} →</a>`;
  const ctaClaim = page.claim([`${pre}.cta.${v.cta}`]);
  const apply = page.val<{ url: string }>(`${pre}.cta.bewerben`);
  const applyClaim = decided ? 0 : page.claim([`${pre}.cta.bewerben`]);
  const applyHtml = decided ? "" : `\n<span class="claim" data-claim="${applyClaim}"><a class="cta apply" href="${esc(apply.url)}">${esc(uiCopy.cta.bewerben)} →</a>${page.mark(applyClaim)}</span>`;
  const applySticky = decided ? "" : `<a class="apply" href="${esc(apply.url)}">${esc(uiCopy.ctaShort.bewerben)}</a>`;
  const facts = keyFacts(page, r, v);
  const links = r.table.facts.filter((f) => f.id.startsWith(`${pre}.model.`) || f.id.startsWith(`${pre}.pdf.`))
    .map((f) => { const x = f.value as { label?: string; title?: string; url: string }; return `<li><a href="${esc(x.url)}">${esc(x.label ?? x.title ?? x.url)}</a></li>`; }).join("");
  const stand = date(r.table.byId.get(`${pre}.name`)?.kind === "structured" ? (r.table.byId.get(`${pre}.name`) as { source: { fetchedAt?: string } }).source.fetchedAt : undefined);

  const html = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)} (${esc(deg.abbreviation)})${test ? ` · ${esc(v.id)}` : ""}</title><style>${css}${test ? testCss : ""}</style></head>
<body${test ? ` data-variant="${esc(v.id)}"` : ""}>
${test ? testBar(nav.find((x) => x.id === p.id)!, nav, v, changed) : ""}
<header class="site"><b>IU</b></header>
<main class="layout"><article>
<p class="eyebrow">Bachelor · ${esc(deg.abbreviation)}</p>
<h1>${esc(page.has(`${pre}.name`) ? page.val<string>(`${pre}.name`) as unknown as string : p.name)}</h1>
${heroV ? `<figure><img src="assets/${path.basename(heroV.file)}" alt="${esc(heroV.alt)}">${heroV.aiGenerated ? "<figcaption>KI-generiert</figcaption>" : ""}</figure>` : ""}
<div class="lead"${mark(leadChanged)}>${lead}</div>
<div${mark(factsChanged)}>${facts}</div>
<div class="ctas">
<span class="claim" data-claim="${ctaClaim}"${mark(ctaChanged)}>${ctaHtml}${page.mark(ctaClaim)}</span>${applyHtml}
</div>
${compare}
${sections}
<footer class="page-end"><ul>${links}</ul><p>${esc(uiCopy.stand)}: ${esc(stand)}</p></footer>
</article>
${test ? `<aside class="rail"><h2>${esc(uiCopy.sections.quellen)}</h2>${page.rail()}</aside>` : ""}</main>
${test ? `<div class="pop" id="pop"></div>` : ""}
<div class="sticky"><span class="name">${esc(p.name)} ${esc(deg.abbreviation)}</span><span class="actions">${applySticky}<a href="${esc(cta.url)}"${mark(ctaChanged)}>${esc(uiCopy.ctaShort[ctaKey])} →</a></span></div>
${test ? `<script>${js}</script>` : ""}
</body></html>
`;
  return { html, claims: page.claims.length };
}

export interface RenderResult {
  programme: Programme;
  ok: boolean;
  errors: string[];
  variants: { id: string; file?: string; skipped?: string }[];
  /** The non-personalised page without test chrome, relative to out/. */
  standalone?: string;
}

function requiredBlocks(r: Readiness, v: VariantSpec): string[] {
  const faq = [...r.blocks.keys()].filter((b) => /^faq-\d+$/.test(b));
  return [...baseBlocks, ...faq, ...v.extraBlocks];
}

interface Plan {
  ok: boolean;
  errors: string[];
  variants: { spec: VariantSpec; skipped?: string }[];
}

/** Which variants a programme gets, and why the others are not generated. Writes nothing. */
function planVariants(p: Programme, get: (q: Programme) => Readiness): Plan {
  const r = get(p);
  const errors = lintUiCopy(r.table).map((x) => `UI copy: ${x}`);
  const variants: Plan["variants"] = [];
  for (const v of variantSpecs(programmes.filter((o) => o.id !== p.id).map((o) => o.id))) {
    const skippedExtra = v.extraBlocks.map((b) => r.blocks.get(b)).find((s) => s?.block.skipped);
    if (skippedExtra) { variants.push({ spec: v, skipped: `${skippedExtra.block.spec.id} ${skippedExtra.block.skipped}` }); continue; }
    const notReady = requiredBlocks(r, v).filter((b) => { const s = r.blocks.get(b); return s && !s.block.skipped && !s.ready; });
    if (notReady.length) {
      errors.push(`${v.id}: ${notReady.map((b) => `${b} (${r.describe(b)})`).join(", ")}`);
      variants.push({ spec: v, skipped: "not ready" });
      continue;
    }
    if (v.compareWith) {
      const o = programmes.find((x) => x.id === v.compareWith)!;
      let or: Readiness;
      try { or = get(o); } catch { variants.push({ spec: v, skipped: `${o.id} has no facts yet` }); continue; }
      if (!or.blocks.get("schwerpunkt")?.ready) { variants.push({ spec: v, skipped: `${o.id}: schwerpunkt ${or.describe("schwerpunkt")}` }); continue; }
    }
    variants.push({ spec: v });
  }
  const ok = errors.length === 0;
  return { ok, errors, variants: ok ? variants : variants.map((x) => (x.skipped ? x : { ...x, skipped: "programme not ready" })) };
}

function navFor(q: Programme, get: (q: Programme) => Readiness): ProgrammeNav {
  let plan: Plan | undefined;
  try { plan = planVariants(q, get); } catch { /* no facts yet */ }
  const variants = plan?.variants ?? [];
  return {
    id: q.id, name: q.name,
    available: new Set(variants.filter((x) => !x.skipped).map((x) => x.spec.id)),
    skipped: new Map(variants.filter((x) => x.skipped).map((x) => [x.spec.id, x.skipped!])),
  };
}

export function renderProgramme(p: Programme, cache: Map<string, Readiness>): RenderResult {
  const get = (q: Programme) => { if (!cache.has(q.id)) cache.set(q.id, readiness(q)); return cache.get(q.id)!; };
  const r = get(p);
  const plan = planVariants(p, get);
  const result: RenderResult = { programme: p, ok: plan.ok, errors: plan.errors, variants: [] };
  const outDir = paths.out(p.id);
  const standaloneDir = paths.out("standalone", p.id);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.rmSync(standaloneDir, { recursive: true, force: true });

  const nav = programmes.map((q) => navFor(q, get));
  for (const { spec: v, skipped } of plan.variants) {
    if (skipped) { result.variants.push({ id: v.id, skipped }); continue; }
    const others = new Map([...cache.entries()].filter(([k]) => k !== p.id));
    const { html } = renderVariant(r, v, others, nav);
    writeFile(path.join(outDir, fileOf(v.id)), html);
    result.variants.push({ id: v.id, file: `${p.id}/${fileOf(v.id)}` });
  }
  const base = plan.variants.find((x) => x.spec.id === "default" && !x.skipped);
  if (result.ok && base) {
    const others = new Map([...cache.entries()].filter(([k]) => k !== p.id));
    writeFile(path.join(standaloneDir, "index.html"), renderVariant(r, base.spec, others, nav, "standalone").html);
    result.standalone = `standalone/${p.id}/index.html`;
  }
  if (result.ok) {
    for (const dir of result.standalone ? [outDir, standaloneDir] : [outDir]) {
      for (const role of ["hero", "career"]) {
        const f = r.table.byId.get(`${p.prefix}.image.${role}`);
        if (f) { const file = (f.value as { file: string }).file; fs.mkdirSync(path.join(dir, "assets"), { recursive: true }); fs.copyFileSync(path.join(root, file), path.join(dir, "assets", path.basename(file))); }
      }
    }
    writeContent(r, result);
  }
  writeReport(r, result);
  return result;
}

function writeContent(r: Readiness, result: RenderResult): void {
  const p = r.table.programme;
  const blocks: Record<string, Sentence[]> = {};
  const used = new Set<string>();
  for (const [id, s] of r.blocks) {
    const d = r.draft(id);
    if (!d) continue;
    blocks[id] = d.sentences;
    for (const x of d.sentences) for (const f of x.facts) used.add(f);
  }
  const facts = r.table.facts.filter((f) => used.has(f.id) || f.kind === "structured" || f.kind === "derived");
  writeJson(paths.out(p.id, "content.json"), {
    programme: { id: p.id, name: p.name, url: p.primary.url },
    structure: "1a",
    variants: result.variants,
    standalone: result.standalone ?? null,
    blocks,
    skipped: Object.fromEntries([...r.blocks].filter(([, s]) => s.block.skipped).map(([id, s]) => [id, s.block.skipped])),
    facts: Object.fromEntries(facts.map((f) => [f.id, f])),
    conflicts: r.table.conflicts,
  });
}

function writeReport(r: Readiness, result: RenderResult): void {
  const p = r.table.programme;
  const lines = [`# Report: ${p.name}`, "", `Rendered: ${result.ok ? "yes" : "**no**"}`, ""];
  if (result.errors.length) lines.push("## Why not rendered", "", ...result.errors.map((e) => `- ${e}`), "");
  lines.push("## Standalone page", "", result.standalone ? `[${result.standalone}](../${result.standalone}): the default page without test bar or review mode` : "not generated", "");
  lines.push("## Variants", "", ...result.variants.map((v) => `- \`${v.id}\`: ${v.file ? `[${v.file}](${path.basename(v.file)})` : `not generated (${v.skipped})`}`), "");
  lines.push("## Blocks", "", "| Block | State | Detail |", "|---|---|---|");
  for (const [id, s] of r.blocks) {
    const detail = [...s.copy.issues.map((i) => `S${i.sentence}: ${i.problem}`), ...s.support.problems.filter(() => s.copy.state === "passing"), s.copy.error ?? ""].filter(Boolean).join("; ");
    lines.push(`| \`${id}\` | ${r.describe(id)} | ${detail.replace(/\|/g, "\\|")} |`);
  }
  lines.push("", "## Source conflicts (page JSON wins)", "");
  lines.push(...(r.table.conflicts.length ? r.table.conflicts.map((c) => `- **${c.topic}**: ${c.detail}`) : ["None."]));
  lines.push("", "## Images", "");
  for (const role of ["hero", "career"]) {
    const f = r.table.byId.get(`${p.prefix}.image.${role}`);
    if (!f) { lines.push(`- ${role}: not found in the source`); continue; }
    const v = f.value as { alt: string; aiGenerated: boolean };
    lines.push(`- ${role}: ${v.alt ? `alt text "${v.alt}"` : "**no alt text in the source**"}${v.aiGenerated ? ", labelled AI-generated" : ""}`);
  }
  if (r.table.rejected.length) lines.push("", "## Agent facts rejected by check:facts", "", ...r.table.rejected.map((x) => `- \`${x}\``));
  lines.push("");
  writeFile(paths.report(p.id), lines.join("\n"));
}

export function writeIndex(): void {
  const journey = fs.existsSync(paths.journey());
  if (journey) fs.copyFileSync(paths.journey(), paths.out("journey.png"));
  const wireframes = fs.existsSync(paths.wireframes());
  if (wireframes) fs.copyFileSync(paths.wireframes(), paths.out("wireframes.html"));
  const rows = programmes.map((p) => {
    const dir = paths.out(p.id);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".html")).sort() : [];
    const ok = files.includes("index.html");
    const links = files.map((f) => `<a href="${esc(p.id)}/${esc(f)}">${esc(f === "index.html" ? "default" : f.replace(/\.html$/, ""))}</a>`).join(" · ");
    const report = fs.existsSync(paths.report(p.id)) ? `<a href="${esc(p.id)}/report.md">report</a>` : "";
    const standalone = fs.existsSync(paths.out("standalone", p.id, "index.html")) ? `<a href="standalone/${esc(p.id)}/index.html">standalone</a>` : "—";
    return `<tr><td>${esc(p.name)}</td><td>${ok ? "✓" : "✗"}</td><td>${standalone}</td><td>${links || "—"}</td><td>${report}</td></tr>`;
  });
  writeFile(paths.out("index.html"), `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Programme pages: test index</title><style>${css} td,th{padding:8px}</style></head><body><main class="layout"><article><h1>Programme pages · test index</h1><p>Static test pages for structure 1a and its variants (1e–1i). Each report says which variants were not generated and why. Standalone pages are the default page without test bar or review mode.</p><table><tr><th>Programme</th><th>Rendered</th><th>Standalone</th><th>Test pages</th><th></th></tr>${rows.join("")}</table>${journey ? `<h2>Journey</h2><p>How visitors reach a programme page and where they go next (wireframe 1k${wireframes ? ` in the <a href="wireframes.html">wireframes</a>` : ""}).</p><a href="journey.png"><img src="journey.png" alt="Journey: entry points lead to the programme page, whose personalisation layer picks one next step by stage (Infomaterial, Beratung, Bewerbung fortsetzen), with Jetzt bewerben always on; afterwards email sequence, advisory call, application and enrolment." style="width:100%;height:auto"></a>` : ""}</article></main></body></html>\n`);
}
