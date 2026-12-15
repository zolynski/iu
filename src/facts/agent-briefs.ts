/** Extract briefs: the prose Claude Code turns into agent facts (step 3). */
import { getProgramme, type Programme } from "../config/programmes.js";
import { glossaryId, glossaryPages } from "../fetch/fetch.js";
import type { PageData } from "../fetch/page-data.js";
import { readJson, writeFile, listFiles } from "../lib/fs.js";
import { hashValue } from "../lib/hash.js";
import { paths, rel } from "../lib/paths.js";
import fs from "node:fs";
import { Topic } from "./schema.js";
import { proseSections, type ProseSection } from "./story.js";

export const extractRulesVersion = "1";

export interface ExtractBrief {
  programme: string;
  prefix: string;
  id: string;
  title: string;
  url: string;
  file: string;
  units: ProseSection["units"];
  hash: string;
}

/** Glossary units only matter where they explain a term the pages use. */
const glossaryTerm = /ECTS|ZFU|Zentralstelle|Wahlpflicht|Zeitmodell|Regelstudienzeit|Teilzeit|Vollzeit|staatlich anerkannt|staatliche Anerkennung|akkreditiert|Akkreditierung|Anerkennung|Anrechnung/;

export function agentPrefix(programme: string): string {
  return programme === glossaryId ? "gl" : getProgramme(programme).prefix;
}

function briefsForPage(programme: string, prefix: string, key: string, url: string, filter?: RegExp): ExtractBrief[] {
  const file = paths.pageJson(programme, key);
  const data = readJson<PageData>(file);
  return proseSections(data)
    .map((s) => ({ ...s, units: filter ? s.units.filter((u) => filter.test(u.text)) : s.units }))
    .filter((s) => s.units.length > 0)
    .map((s) => {
      const id = programme === glossaryId ? `${key}-${s.id}` : s.id;
      return {
        programme, prefix, id, title: s.title, url, file: rel(file), units: s.units,
        hash: hashValue({ units: s.units, rules: extractRulesVersion }),
      };
    });
}

export function extractBriefs(programme: string): ExtractBrief[] {
  if (programme === glossaryId) {
    return glossaryPages.flatMap((g) => briefsForPage(glossaryId, "gl", g.key, g.url, glossaryTerm));
  }
  const p: Programme = getProgramme(programme);
  return briefsForPage(p.id, p.prefix, p.primary.key, p.primary.url);
}

function renderBrief(b: ExtractBrief): string {
  const target = rel(paths.facts(b.programme, "agent"));
  const units = b.units.map((u) => `### \`${u.pointer}\`\n\n${u.text}\n`).join("\n");
  return `# Extract brief: ${b.programme} / ${b.id}

- Brief: \`${b.id}\`
- Brief hash: \`${b.hash}\`
- Source: ${b.url}
- File: \`${b.file}\`
- Target: \`${target}\`
- Check: \`npm run pipeline -- check:facts --programme ${b.programme}\`

## Task

Turn the prose below into **agent facts**: atomic, self-contained statements a
prospect would care about. One claim per fact. Skip marketing phrases with no
checkable content ("höchste Qualität"), navigation text and repeated content.

For every fact, add an entry to \`facts\` in the target file:

\`\`\`json
{
  "id": "${b.prefix}.txt.<short-slug>",
  "kind": "agent",
  "brief": "${b.id}",
  "topic": "<one of: ${Topic.options.join(", ")}>",
  "label": "<short German label>",
  "value": "<the fact as one German sentence, in your words>",
  "source": {
    "url": "${b.url}",
    "file": "${b.file}",
    "pointer": "<the unit's pointer, exactly as given below>",
    "excerpt": "<verbatim text copied from that unit that states the fact>"
  }
}
\`\`\`

Then set \`briefs["${b.id}"] = { "briefHash": "${b.hash}" }\`. If the section has
nothing worth extracting, set \`{ "briefHash": "${b.hash}", "skipped": "<why>" }\` instead.

Rules, enforced by \`check:facts\`:

- \`excerpt\` is copied verbatim from the unit at \`pointer\` (whitespace may differ).
- Every number and acronym in \`value\` appears in \`excerpt\`.
- IDs start with \`${b.prefix}.txt.\` and are unique. Never edit \`structured.json\`.
- Write values in German with informal address only if quoting; otherwise neutral.

## Units

${units}`;
}

export function writeExtractBriefs(programme: string): ExtractBrief[] {
  const briefs = extractBriefs(programme);
  const dir = paths.extractBriefDir(programme);
  for (const f of listFiles(dir, ".brief.md")) fs.rmSync(f);
  for (const b of briefs) writeFile(paths.extractBrief(programme, b.id), renderBrief(b));
  return briefs;
}
