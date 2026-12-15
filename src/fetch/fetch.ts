import { programmes, type Programme } from "../config/programmes.js";
import { writeFile, writeJson, readJson, exists } from "../lib/fs.js";
import { sha256 } from "../lib/hash.js";
import { paths, rel } from "../lib/paths.js";
import { get } from "./http.js";
import { readPageData, sanitiseHtml, stripRequestEcho, type PageData } from "./page-data.js";
import { pdfPageTexts } from "./pdf-text.js";
import { selectImages } from "./images.js";

export interface ManifestEntry {
  file: string;
  url: string;
  fetchedAt: string;
  contentType: string;
  /** SHA-256 of the bytes as received. */
  sha256Received: string;
  /** SHA-256 of the file as stored (differs when the request echo was stripped). */
  sha256Stored: string;
}

export type Manifest = Record<string, ManifestEntry>;

export function readManifest(programme: string): Manifest {
  const file = paths.manifest(programme);
  return exists(file) ? readJson<Manifest>(file) : {};
}

async function fetchPage(p: Programme, key: string, url: string, manifest: Manifest): Promise<PageData> {
  const res = await get(url);
  const html = new TextDecoder().decode(res.bytes);
  const data = stripRequestEcho(readPageData(html));
  const stored = sanitiseHtml(html, data);
  const htmlFile = paths.pageHtml(p.id, key);
  const jsonFile = paths.pageJson(p.id, key);
  writeFile(htmlFile, stored);
  writeJson(jsonFile, data);
  const fetchedAt = new Date().toISOString();
  manifest[rel(htmlFile)] = {
    file: rel(htmlFile), url, fetchedAt, contentType: res.contentType,
    sha256Received: sha256(res.bytes), sha256Stored: sha256(stored),
  };
  manifest[rel(jsonFile)] = {
    file: rel(jsonFile), url, fetchedAt, contentType: "application/json",
    sha256Received: sha256(res.bytes), sha256Stored: sha256(JSON.stringify(data)),
  };
  console.log(`  page  ${key.padEnd(18)} ${url}`);
  return data;
}

async function fetchBinary(file: string, url: string, manifest: Manifest): Promise<Uint8Array> {
  const res = await get(url);
  writeFile(file, res.bytes);
  const h = sha256(res.bytes);
  manifest[rel(file)] = {
    file: rel(file), url, fetchedAt: new Date().toISOString(), contentType: res.contentType,
    sha256Received: h, sha256Stored: h,
  };
  return res.bytes;
}

interface Attachment { url: string; title: string }

const pdfNames: Record<string, string> = { Studienablaufplan: "studienablaufplan", Modulhandbuch: "modulhandbuch" };

export async function fetchProgramme(p: Programme, refresh: boolean): Promise<void> {
  if (!refresh && exists(paths.manifest(p.id))) {
    console.log(`${p.id}: sources present, skipping (use --refresh to re-fetch)`);
    return;
  }
  console.log(`${p.id}:`);
  const manifest: Manifest = {};
  const primary = await fetchPage(p, p.primary.key, p.primary.url, manifest);
  for (const m of p.otherModels) await fetchPage(p, m.key, m.url, manifest);

  const product = primary.props.productData as { attachments?: Attachment[] } | undefined;
  for (const a of product?.attachments ?? []) {
    const name = pdfNames[a.title.trim()];
    if (!name) continue;
    const bytes = await fetchBinary(paths.pdf(p.id, name), a.url, manifest);
    const pages = await pdfPageTexts(bytes);
    writeJson(paths.pdfPages(p.id, name), { source: rel(paths.pdf(p.id, name)), url: a.url, pages });
    console.log(`  pdf   ${name.padEnd(18)} ${pages.length} pages`);
  }

  for (const img of selectImages(primary)) {
    await fetchBinary(paths.image(p.id, img.file), img.url, manifest);
    console.log(`  image ${img.file}`);
  }

  writeJson(paths.manifest(p.id), manifest);
}

/** Public iu.de pages that explain terms the programme pages use (glossary source). */
export const glossaryPages = [
  { key: "fernstudium-faq", url: "https://www.iu.de/fernstudium/faq/" },
  { key: "akkreditierung", url: "https://www.iu.de/hochschule/qualitaet/akkreditierung/" },
];

export const glossaryId = "_glossary";

async function fetchGlossary(refresh: boolean): Promise<void> {
  if (!refresh && exists(paths.manifest(glossaryId))) return;
  console.log(`${glossaryId}:`);
  const manifest: Manifest = {};
  const g = { id: glossaryId } as Programme;
  for (const page of glossaryPages) await fetchPage(g, page.key, page.url, manifest);
  writeJson(paths.manifest(glossaryId), manifest);
}

export async function fetchAll(selected: Programme[] = programmes, refresh = false): Promise<void> {
  for (const p of selected) await fetchProgramme(p, refresh);
  await fetchGlossary(refresh);
}
