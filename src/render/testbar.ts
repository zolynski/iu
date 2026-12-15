/** Test bar above every generated page: switch programme and journey (wireframe B), toggle sources. Tooling, not end-user copy. */
import type { VariantSpec } from "../structure/1a.js";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const fileOf = (variant: string) => (variant === "default" ? "index.html" : `${variant}.html`);

export interface ProgrammeNav {
  id: string;
  name: string;
  /** Variant ids rendered for this programme; empty when it is not rendered. */
  available: Set<string>;
  skipped: Map<string, string>;
}

/** The page to open when switching programme: the same journey if it exists there, else the default page. */
export function switchTarget(variant: string, from: string, to: string, available: Set<string>): string {
  if (available.has(variant)) return variant;
  if (variant === `vergleich-${to}` && available.has(`vergleich-${from}`)) return `vergleich-${from}`;
  return "default";
}

type Wireframe = "1e" | "1f" | "1g" | "1h" | "1i";

const journeys: Record<Wireframe, { label: string; signal: (ctx: { name: string; other?: string }) => string }> = {
  "1e": { label: "Default", signal: () => "none" },
  "1f": { label: "Search", signal: ({ name }) => `search query / ad UTM „${name.toLowerCase()} studieren neben dem job“` },
  "1g": { label: "Comparing", signal: ({ other }) => `session history: viewed ${other ?? "another programme"} on this visit` },
  "1h": { label: "Returning", signal: () => "first-party cookie (consented): already requested Infomaterial" },
  "1i": { label: "Application open", signal: () => "first-party cookie (consented): application started, not sent" },
};

export function testBar(current: ProgrammeNav, all: ProgrammeNav[], v: VariantSpec, changed: string[]): string {
  const programmeOptions = all.map((p) => {
    const target = switchTarget(v.id, current.id, p.id, p.available);
    const href = p.id === current.id ? fileOf(v.id) : `../${p.id}/${fileOf(target)}`;
    return `<option value="${esc(href)}"${p.id === current.id ? " selected" : ""}${p.available.size ? "" : " disabled"}>${esc(p.name)}</option>`;
  }).join("");

  const compare = [...current.available].filter((id) => id.startsWith("vergleich-"));
  const tab = (wf: Wireframe, variant: string | undefined, reason?: string) => {
    const text = `${wf} · ${journeys[wf].label}`;
    if (!variant) return `<span class="tb-off" title="${esc(reason ?? "not generated")}">${esc(text)}</span>`;
    return `<a href="${esc(fileOf(variant))}"${v.wireframe === wf ? ` class="on" aria-current="page"` : ""}>${esc(text)}</a>`;
  };
  const compareWith = v.compareWith ? `vergleich-${v.compareWith}` : compare[0];
  const compareSelect = compare.length > 1
    ? `<select data-nav aria-label="Programme viewed before">${compare.map((id) => {
        const name = all.find((p) => `vergleich-${p.id}` === id)?.name ?? id;
        return `<option value="${esc(fileOf(id))}"${id === compareWith ? " selected" : ""}>${esc(name)}</option>`;
      }).join("")}</select>`
    : "";

  const name = current.name;
  const other = all.find((p) => p.id === v.compareWith)?.name;
  const journey = journeys[v.wireframe as Wireframe];
  const signal = journey.signal({ name, other });
  return `<div class="testbar" role="region" aria-label="Test controls">
<div class="tb-row">
<span class="tb-tag">Test</span>
<label>Programme <select data-nav>${programmeOptions}</select></label>
<nav class="tb-journeys" aria-label="Journey">
${tab("1e", current.available.has("default") ? "default" : undefined)}
${tab("1f", current.available.has("teilzeit") ? "teilzeit" : undefined, current.skipped.get("teilzeit"))}
<span class="tb-group">${tab("1g", compareWith)}${compareSelect}</span>
${tab("1h", current.available.has("wiederkehrend") ? "wiederkehrend" : undefined, current.skipped.get("wiederkehrend"))}
${tab("1i", current.available.has("bewerbung-offen") ? "bewerbung-offen" : undefined, current.skipped.get("bewerbung-offen"))}
</nav>
<span class="tb-tools"><button type="button" id="changes-toggle" aria-pressed="false"${changed.length ? "" : " disabled"}>Mark changes</button><button type="button" id="review-toggle" aria-pressed="false">Show sources</button></span>
</div>
<p class="tb-signal">Faked signal: ${esc(signal)}. Nothing is read from the visitor. ${changed.length ? `Changed from default: ${esc(changed.join(", "))}.` : "Baseline page."}</p>
</div>`;
}
