/** Structured facts: read by code from productData, page props and the Modulhandbuch (ADR 0010). */
import type { Programme, StudyModelPage } from "../config/programmes.js";
import { readManifest } from "../fetch/fetch.js";
import type { PageData } from "../fetch/page-data.js";
import { selectImages } from "../fetch/images.js";
import { readJson, writeJson, exists } from "../lib/fs.js";
import { pointerOf, resolvePointer } from "../lib/json-pointer.js";
import { paths, rel } from "../lib/paths.js";
import { htmlToText, normalise } from "../lib/text.js";
import type { StructuredFact } from "./schema.js";
import { isVisible } from "./story.js";

type Node = Record<string, unknown>;

interface Ctx {
  p: Programme;
  facts: StructuredFact[];
  fetchedAt: (file: string) => string;
}

function excerptOf(v: unknown): string {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 600 ? s.slice(0, 600) + "…" : s;
}

function add(ctx: Ctx, page: StudyModelPage, data: PageData, id: string, label: string, pointer: string, value?: unknown): void {
  const raw = resolvePointer(data, pointer);
  if (raw === undefined || raw === null || raw === "") return;
  const file = rel(paths.pageJson(ctx.p.id, page.key));
  ctx.facts.push({
    id: `${ctx.p.prefix}.${id}`, kind: "structured", label,
    value: value === undefined ? raw : value,
    source: { url: page.url, file, pointer, fetchedAt: ctx.fetchedAt(file), excerpt: excerptOf(raw) },
  });
}

function semesterNumber(title: string, index: number): number {
  const m = /^(\d+)\./.exec(title.trim());
  return m ? Number(m[1]) : index + 1;
}

function curriculum(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const semesters = ((data.props.productData as Node).semesters ?? []) as Node[];
  semesters.forEach((sem, si) => {
    const title = normalise(String(sem.title ?? ""));
    const modules = (sem.modules ?? []) as Node[];
    if (/^wahlpflicht/i.test(title)) {
      const used = new Map<string, number>();
      modules.forEach((mod, mi) => {
        const group = normalise(String(mod.title ?? ""));
        const base0 = /Wahlpflichtmodul\s+([A-Z])\b/i.exec(group)?.[1]?.toLowerCase() ?? String(mi + 1);
        const seen = (used.get(base0) ?? 0) + 1;
        used.set(base0, seen);
        const letter = seen === 1 ? base0 : `${base0}${seen}`;
        const base = `/props/productData/semesters/${si}/modules/${mi}`;
        add(ctx, page, data, `wpf.${letter}`, `Wahlpflichtbereich ${letter.toUpperCase()}`, `${base}/title`, group);
        ((mod.courses ?? []) as Node[]).forEach((c, ci) => {
          add(ctx, page, data, `wpf.${letter}.c${ci + 1}`, `Wahlpflicht ${letter.toUpperCase()}: Kurs`, `${base}/courses/${ci}`,
            { group: letter.toUpperCase(), title: normalise(String(c.title)), ects: c.ects });
        });
      });
      return;
    }
    const n = semesterNumber(title, si);
    let k = 0;
    modules.forEach((mod, mi) => {
      ((mod.courses ?? []) as Node[]).forEach((c, ci) => {
        k++;
        add(ctx, page, data, `sem${n}.c${k}`, `${n}. Semester: Kurs`, `/props/productData/semesters/${si}/modules/${mi}/courses/${ci}`,
          { semester: n, title: normalise(String(c.title)), ects: c.ects });
      });
    });
  });
}

function pricing(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const tiers = ((data.props.productData as Node).pricing ?? []) as Node[];
  tiers.forEach((t, i) => {
    const months = Number(t.duration);
    const base = `/props/productData/pricing/${i}`;
    add(ctx, page, data, `fee.${months}`, `Gebühr Zeitmodell ${String(t.timeModelTitle)}`, base, {
      timeModel: t.timeModelTitle, months, monthlyRate: t.monthlyRate, currency: t.currency,
    });
    add(ctx, page, data, `timemodel.${months}`, `Zeitmodell ${String(t.timeModelTitle)}`, base, {
      timeModel: t.timeModelTitle, months, subtitle: t.timeModelSubtitle,
      description: htmlToText(String(t.timeModelDescription ?? "")),
      bullets: htmlToText(String(t.bulletPoints ?? "")).split("•").map((x) => x.trim()).filter(Boolean),
    });
  });
  const costs = ((data.props.productData as Node).additional_costs ?? []) as Node[];
  costs.forEach((c, i) => {
    const title = normalise(String(c.title));
    const text = htmlToText(String(c.content ?? ""));
    const base = `/props/productData/additional_costs/${i}`;
    add(ctx, page, data, `cost.${c.id}`, `Zusatzkosten: ${title}`, base, { title, text });
    const amount = /Graduierung/i.test(title) ? /(\d[\d.]*)\s*(?:Euro|€)/.exec(text)?.[1] : undefined;
    if (amount) add(ctx, page, data, "fee.graduation", "Graduierungsgebühr", base, { amount: Number(amount.replace(/\./g, "")), currency: "EUR" });
  });
}

function admission(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const reqs = ((data.props.productData as Node).admission_requirements ?? []) as Node[];
  reqs.forEach((r, i) => {
    add(ctx, page, data, `admission.${i + 1}`, `Zulassung: ${normalise(String(r.headline))}`, `/props/productData/admission_requirements/${i}`, {
      headline: normalise(String(r.headline)), text: htmlToText(String(r.description ?? "")),
    });
  });
}

function keyFacts(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  add(ctx, page, data, "name", "Studiengang", "/props/productData/title");
  add(ctx, page, data, "degree", "Abschluss", "/props/productData/degree");
  add(ctx, page, data, "ects", "ECTS-Punkte", "/props/ects", Number(data.props.ects));
  add(ctx, page, data, "semesters", "Regelstudienzeit in Semestern", "/props/semesters", Number(data.props.semesters));
  add(ctx, page, data, "timemodels", "Zeitmodelle in Monaten", "/props/timeModelsInMonths",
    String(data.props.timeModelsInMonths).split(",").map((x) => Number(x.trim())));
  add(ctx, page, data, "zfu", "ZFU-Zulassungsnummer", "/props/zfu");
  add(ctx, page, data, "accreditation", "Akkreditierung und Zulassung", "/props/accreditedProducts");
  add(ctx, page, data, "locations", "Studienort", "/props/locations");
}

function studyModel(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const degree = (data.props.productData as Node).degree as Node | undefined;
  add(ctx, page, data, `model.${page.key}`, `Studienmodell ${page.label}`, "/props/ects", {
    label: page.label, url: page.url, ects: Number(data.props.ects), semesters: Number(data.props.semesters),
    degree: degree?.abbreviation, locations: data.props.locations,
  });
}

function stories(data: PageData): Record<string, Node> {
  return (data.props.storiesByUuid ?? {}) as Record<string, Node>;
}

function findNode(node: unknown, tokens: (string | number)[], test: (n: Node) => boolean): { node: Node; pointer: string } | undefined {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const r = findNode(node[i], [...tokens, i], test);
      if (r) return r;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  const n = node as Node;
  if (test(n)) return { node: n, pointer: pointerOf(tokens) };
  for (const [k, v] of Object.entries(n)) {
    const r = findNode(v, [...tokens, k], test);
    if (r) return r;
  }
  return undefined;
}

function ctas(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  for (const [uuid, story] of Object.entries(stories(data))) {
    if (/Leadform/i.test(String(story.name))) {
      add(ctx, page, data, "cta.infomaterial", "Infomaterial anfordern (Formular auf der Programmseite)", `/props/storiesByUuid/${uuid}/content`,
        { url: page.url, action: "Studienbroschüre anfordern" });
      break;
    }
  }
  const options = ((data.props.contactBubbleGroup as Node | undefined)?.options ?? []) as Node[];
  const callback = options.findIndex((o) => o.type === "callback");
  if (callback >= 0) {
    add(ctx, page, data, "cta.beratung", "Studienberatung: Rückruf vereinbaren", `/props/contactBubbleGroup/options/${callback}`,
      { url: page.url, action: normalise(String(options[callback]!.headline)) });
  }
  const apply = findNode(stories(data), ["props", "storiesByUuid"], (n) =>
    n.component === "button" && /^\/?obw\//.test(String(((n.href as Node | undefined)?.cached_url) ?? "")));
  if (apply) {
    const href = String((apply.node.href as Node).cached_url).replace(/^\//, "");
    add(ctx, page, data, "cta.bewerben", "Online bewerben", apply.pointer, { url: `https://www.iu.de/${href}`, action: normalise(String(apply.node.text)) });
  }
}

function faqAndCareers(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const body = ((data.props.page as Node).content as Node).body as Node[];
  body.forEach((section, si) => {
    if (!isVisible(section)) return;
    const base = ["props", "page", "content", "body", si];
    const nav = String(section.pageNavigationTitle ?? "");
    const items: { node: Node; pointer: string }[] = [];
    const collect = (node: unknown, tokens: (string | number)[]) => {
      if (Array.isArray(node)) return node.forEach((x, i) => collect(x, [...tokens, i]));
      if (!node || typeof node !== "object") return;
      const n = node as Node;
      if (!isVisible(n)) return;
      if (n.component === "accordion-item" && typeof n.title === "string" && n.title.trim()) items.push({ node: n, pointer: pointerOf(tokens) });
      for (const [k, v] of Object.entries(n)) if (k !== "conditions") collect(v, [...tokens, k]);
    };
    collect(section, base);
    if (items.length === 0) return;
    const isFaq = /faq/i.test(nav);
    const isCareer = !isFaq && JSON.stringify(section).match(/karriere/i) !== null;
    if (!isFaq && !isCareer) return;
    items.forEach((it, i) => {
      const kind = isFaq ? "faq" : "career";
      add(ctx, page, data, `${kind}.${i + 1}`, isFaq ? "Häufige Frage" : "Berufsbild", `${it.pointer}/title`, {
        title: normalise(String(it.node.title)), itemPointer: it.pointer,
      });
    });
  });
}

function images(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  for (const img of selectImages(data)) {
    add(ctx, page, data, `image.${img.role}`, img.role === "hero" ? "Titelbild" : "Bild Karriere", img.pointer, {
      file: rel(paths.image(ctx.p.id, img.file)), alt: img.alt, aiGenerated: img.aiGenerated,
    });
  }
}

interface PdfPages { url: string; pages: string[] }

/** Course descriptions from the Modulhandbuch, for the compulsory courses of the curriculum. */
function modulhandbuch(ctx: Ctx): void {
  const file = paths.pdfPages(ctx.p.id, "modulhandbuch");
  if (!exists(file)) return;
  const mhb = readJson<PdfPages>(file);
  const pdfFile = rel(paths.pdf(ctx.p.id, "modulhandbuch"));
  const fetchedAt = ctx.fetchedAt(pdfFile);
  const wanted = new Map<string, string>();
  for (const f of ctx.facts) {
    const v = f.value as { title?: string; semester?: number };
    if (/\.sem\d+\.c\d+$/.test(f.id) && v.title && !/^Wahlpflichtmodul/.test(v.title)) wanted.set(normalise(v.title).toLowerCase(), f.id);
  }
  const done = new Set<string>();
  mhb.pages.forEach((raw, i) => {
    const codeMatch = /Kurscode:\s*(\S+)/.exec(raw);
    if (!codeMatch || !/Beschreibung des Kurses/.test(raw)) return;
    const title = normalise(raw.slice(0, codeMatch.index));
    const courseFact = wanted.get(title.toLowerCase());
    if (!courseFact || done.has(courseFact)) return;
    let desc = raw.split(/Beschreibung des Kurses/)[1] ?? "";
    desc = desc.split(/Kursziele/)[0] ?? desc;
    desc = normalise(desc.replace(/www\.iu\.org[\s\S]*$/, ""));
    if (!desc) return;
    done.add(courseFact);
    ctx.facts.push({
      id: `${ctx.p.prefix}.mhb.${codeMatch[1]!.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      kind: "structured", label: `Kursbeschreibung: ${title}`,
      value: { course: title, courseFact, description: desc },
      source: { url: mhb.url, file: pdfFile, page: i + 1, fetchedAt, excerpt: desc },
    });
  });
  // One module's workload, so "ECTS" can be explained from the source.
  for (let i = 0; i < mhb.pages.length; i++) {
    const t = normalise(mhb.pages[i]!);
    const m = /ECTS- ?Credits (\d+) Zeitaufwand Studierende (\d+) h/.exec(t);
    if (m) {
      ctx.facts.push({
        id: `${ctx.p.prefix}.mhb.workload`, kind: "structured", label: "Arbeitsaufwand je Modul laut Modulhandbuch",
        value: { ects: Number(m[1]), hours: Number(m[2]) },
        source: { url: mhb.url, file: pdfFile, page: i + 1, fetchedAt, excerpt: m[0] },
      });
      break;
    }
  }
}

function pdfAttachments(ctx: Ctx, page: StudyModelPage, data: PageData): void {
  const atts = ((data.props.productData as Node).attachments ?? []) as Node[];
  atts.forEach((a, i) => {
    const title = normalise(String(a.title));
    add(ctx, page, data, `pdf.${title.toLowerCase()}`, title, `/props/productData/attachments/${i}`, { title, url: a.url });
  });
}

export function extractStructured(p: Programme): StructuredFact[] {
  const manifest = readManifest(p.id);
  const ctx: Ctx = { p, facts: [], fetchedAt: (file) => manifest[file]?.fetchedAt ?? "" };
  const primary = readJson<PageData>(paths.pageJson(p.id, p.primary.key));
  keyFacts(ctx, p.primary, primary);
  curriculum(ctx, p.primary, primary);
  pricing(ctx, p.primary, primary);
  admission(ctx, p.primary, primary);
  ctas(ctx, p.primary, primary);
  faqAndCareers(ctx, p.primary, primary);
  images(ctx, p.primary, primary);
  pdfAttachments(ctx, p.primary, primary);
  studyModel(ctx, p.primary, primary);
  for (const m of p.otherModels) studyModel(ctx, m, readJson<PageData>(paths.pageJson(p.id, m.key)));
  modulhandbuch(ctx);
  const ids = new Set<string>();
  for (const f of ctx.facts) {
    if (ids.has(f.id)) throw new Error(`Duplicate structured fact id ${f.id}`);
    ids.add(f.id);
  }
  return ctx.facts;
}

export function writeStructured(p: Programme): number {
  if (!exists(paths.manifest(p.id))) throw new Error(`${p.id}: no sources. Run: npm run pipeline -- fetch`);
  const facts = extractStructured(p);
  writeJson(paths.facts(p.id, "structured"), { programme: p.id, facts });
  return facts.length;
}

