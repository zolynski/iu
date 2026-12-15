/** The Inertia data-page JSON embedded in every iu.de programme page (ADR 0001). */

const scriptRe = /(<script data-page="app" type="application\/json">)([\s\S]*?)(<\/script>)/;

/** Fields the page echoes about our own request. Not IU content; never stored (ADR 0006). */
export const requestEchoFields = ["userAgent", "cloudfrontViewerCountry", "viewerPhoneCode"] as const;

export interface PageData {
  component: string;
  url: string;
  props: Record<string, unknown>;
  [key: string]: unknown;
}

export function readPageData(html: string): PageData {
  const m = scriptRe.exec(html);
  if (!m) throw new Error('No <script data-page="app"> found: page shape changed?');
  const data = JSON.parse(m[2]!) as PageData;
  if (!data.props || typeof data.props !== "object") throw new Error("data-page JSON has no props");
  return data;
}

export function stripRequestEcho(data: PageData): PageData {
  const props = { ...data.props };
  for (const f of requestEchoFields) delete props[f];
  return { ...data, props };
}

/** The page HTML with its data-page JSON replaced by the sanitised one. */
export function sanitiseHtml(html: string, data: PageData): string {
  const json = JSON.stringify(data).replace(/<\//g, "<\\/");
  const out = html.replace(scriptRe, (_all, open: string, _body: string, close: string) => open + json + close);
  for (const f of requestEchoFields) {
    if (new RegExp(`"${f}"\\s*:`).test(out)) throw new Error(`Request echo field "${f}" still present in HTML`);
  }
  return out;
}
