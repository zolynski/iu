const userAgent = "iu-programme-pages/0.1 (content pipeline; sequential, cached)";

export interface Fetched {
  url: string;
  bytes: Uint8Array;
  contentType: string;
}

/** One polite GET. Fails loudly instead of retrying in a loop. */
export async function get(url: string): Promise<Fetched> {
  const res = await fetch(url, { headers: { "user-agent": userAgent, accept: "*/*" }, redirect: "follow" });
  if (!res.ok) throw new Error(`GET ${url} → HTTP ${res.status}`);
  return {
    url: res.url || url,
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType: res.headers.get("content-type") ?? "application/octet-stream",
  };
}
