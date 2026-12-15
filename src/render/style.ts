export const css = `
:root { --ink:#1b1b1b; --muted:#666; --line:#e4e2dd; --bg:#fff; --soft:#f6f5f2; --accent:#1b1b1b; --mark:#b3261e; }
* { box-sizing:border-box; }
body { margin:0; font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif; color:var(--ink); background:var(--bg); }
a { color:inherit; }
.site { display:flex; align-items:center; justify-content:space-between; padding:12px 20px; border-bottom:1px solid var(--line); }
.site b { letter-spacing:.04em; }
.layout { max-width:1180px; margin:0 auto; padding:0 20px 120px; display:grid; grid-template-columns:minmax(0,1fr); gap:40px; }
article { max-width:720px; }
.eyebrow { color:var(--muted); font-size:14px; margin:28px 0 4px; }
h1 { font-size:34px; line-height:1.15; margin:0 0 16px; hyphens:auto; overflow-wrap:break-word; }
figure { margin:0 0 16px; }
figure img { width:100%; aspect-ratio:16/9; object-fit:cover; filter:grayscale(1); border-radius:6px; display:block; }
figcaption { font-size:12px; color:var(--muted); margin-top:4px; }
.lead { font-size:18px; }
.facts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1px; background:var(--line); border:1px solid var(--line); border-radius:6px; overflow:hidden; margin:20px 0; }
.facts div { background:var(--bg); padding:10px 12px; }
.facts dt { font-size:12px; color:var(--muted); }
.facts dd { margin:0; font-weight:600; }
.facts .em dd { text-decoration:underline; text-decoration-thickness:2px; text-underline-offset:3px; }
.ctas { display:grid; gap:10px; margin:8px 0 28px; }
.cta { display:block; text-align:center; background:var(--accent); color:#fff; text-decoration:none; padding:14px 18px; border-radius:6px; font-weight:600; }
.cta.apply, .sticky a.apply { background:var(--bg); color:var(--accent); border:2px solid var(--accent); }
.cta.apply { padding:12px 18px; }
details { border-top:1px solid var(--line); }
details:last-of-type { border-bottom:1px solid var(--line); }
summary { cursor:pointer; padding:14px 0; font-weight:600; list-style:none; display:flex; justify-content:space-between; }
summary::after { content:"+"; color:var(--muted); }
details[open] summary::after { content:"−"; }
details > div { padding:0 0 18px; overflow-x:auto; }
table { width:100%; border-collapse:collapse; font-size:14px; margin:10px 0; }
th, td { text-align:left; padding:6px 8px; border-bottom:1px solid var(--line); vertical-align:top; }
th { font-weight:600; color:var(--muted); }
td.num { text-align:right; white-space:nowrap; }
.compare { background:var(--soft); border-radius:6px; padding:14px 16px; margin:0 0 24px; }
.compare h2 { font-size:18px; margin:0 0 8px; }
.page-end { font-size:13px; color:var(--muted); margin-top:28px; }
.sticky { position:fixed; left:0; right:0; bottom:0; display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 20px; background:var(--bg); border-top:1px solid var(--line); }
.sticky .name { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sticky .actions { display:flex; gap:8px; flex-shrink:0; }
.sticky a { background:var(--accent); color:#fff; text-decoration:none; padding:8px 14px; border-radius:6px; font-weight:600; white-space:nowrap; }
.sticky a.apply { padding:6px 12px; }
.mark { display:none; color:var(--mark); font-size:11px; margin-left:1px; cursor:pointer; }
.rail { display:none; }
body.review .mark { display:inline; }
body.review .claim.hi { background:#fff1c2; }
.pop { display:none; }
body.review .pop.open { display:block; position:fixed; left:12px; right:12px; bottom:64px; max-height:50vh; overflow:auto; background:#fff; border:1px solid var(--line); box-shadow:0 6px 24px rgba(0,0,0,.15); border-radius:8px; padding:12px; font-size:13px; z-index:5; }
.src { margin:0 0 10px; }
.src b { display:block; }
.src code { font-size:11px; word-break:break-all; }
.src q { display:block; color:var(--muted); margin:2px 0; }
@media (min-width: 1024px) {
  .facts { grid-template-columns:repeat(3,minmax(0,1fr)); }
  body.review .layout { grid-template-columns:minmax(0,720px) minmax(0,1fr); }
  body.review .rail { display:block; position:sticky; top:12px; align-self:start; max-height:calc(100vh - 24px); overflow:auto; font-size:13px; border-left:1px solid var(--line); padding-left:16px; }
  body.review .pop.open { display:none; }
  .rail .entry { padding:6px; border-radius:4px; }
  .rail .entry.hi { background:#fff1c2; }
  .rail h2 { font-size:14px; }
}
`;

/** Test bar and change markers: test pages only. */
export const testCss = `
.testbar { background:#20232a; color:#e8e8e8; font-size:13px; padding:8px 20px; border-bottom:3px solid #f2c94c; }
.tb-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px 14px; }
.tb-tag { background:#f2c94c; color:#20232a; font-weight:700; text-transform:uppercase; letter-spacing:.06em; font-size:11px; padding:2px 6px; border-radius:3px; }
.testbar select, .testbar button { font:inherit; color:inherit; background:#2f333c; border:1px solid #4a4f5a; border-radius:4px; padding:3px 6px; }
.testbar button { cursor:pointer; }
.testbar button[aria-pressed="true"] { background:#f2c94c; color:#20232a; border-color:#f2c94c; }
.testbar button:disabled { opacity:.4; cursor:default; }
.tb-journeys { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }
.tb-journeys a, .tb-off { padding:3px 8px; border-radius:4px; text-decoration:none; border:1px solid #4a4f5a; white-space:nowrap; }
.tb-journeys a.on { background:#e8e8e8; color:#20232a; border-color:#e8e8e8; font-weight:600; }
.tb-off { opacity:.4; cursor:not-allowed; }
.tb-group { display:inline-flex; gap:4px; align-items:center; }
.tb-tools { margin-left:auto; display:flex; gap:6px; }
.tb-signal { margin:6px 0 0; color:#b9bdc6; }
body.changes [data-changed] { outline:2px dashed var(--mark); outline-offset:4px; border-radius:2px; }
`;

export const js = `
const body = document.body, params = new URLSearchParams(location.search);
const review = document.getElementById("review-toggle"), changes = document.getElementById("changes-toggle");
function setMode(cls, btn, on) { body.classList.toggle(cls, on); btn.setAttribute("aria-pressed", String(on)); }
function state() {
  const q = new URLSearchParams();
  if (body.classList.contains("review")) q.set("sources", "1");
  if (body.classList.contains("changes")) q.set("changes", "1");
  const s = q.toString(); return s ? "?" + s : "";
}
function sync() { try { history.replaceState(null, "", location.pathname + state()); } catch (e) {} }
setMode("review", review, params.get("sources") === "1");
setMode("changes", changes, params.get("changes") === "1" && !changes.disabled);
review.addEventListener("click", () => { setMode("review", review, !body.classList.contains("review")); sync(); });
changes.addEventListener("click", () => { setMode("changes", changes, !body.classList.contains("changes")); sync(); });
document.querySelectorAll(".testbar a").forEach(a => a.addEventListener("click", e => { e.preventDefault(); location.href = a.getAttribute("href") + state(); }));
document.querySelectorAll(".testbar select[data-nav]").forEach(s => s.addEventListener("change", () => { location.href = s.value + state(); }));
const pop = document.getElementById("pop");
function highlight(n, on) {
  document.querySelectorAll('[data-claim="' + n + '"]').forEach(e => e.classList.toggle("hi", on));
  const r = document.getElementById("src-" + n); if (!r) return;
  r.classList.toggle("hi", on);
  if (on && getComputedStyle(r.parentElement).display !== "none") r.parentElement.scrollTop = r.offsetTop - r.parentElement.offsetTop - 12;
}
document.querySelectorAll(".claim").forEach(el => {
  el.addEventListener("mouseenter", () => { if (body.classList.contains("review")) highlight(el.dataset.claim, true); });
  el.addEventListener("mouseleave", () => highlight(el.dataset.claim, false));
});
document.querySelectorAll(".mark").forEach(m => m.addEventListener("click", e => {
  e.preventDefault();
  const r = document.getElementById("src-" + m.dataset.claim);
  pop.innerHTML = r ? r.innerHTML : ""; pop.classList.add("open");
  const rail = document.querySelector(".rail"); if (r && rail && getComputedStyle(rail).display !== "none") r.scrollIntoView({ block: "nearest" });
}));
document.addEventListener("click", e => { if (!e.target.closest(".mark") && !e.target.closest("#pop")) pop.classList.remove("open"); });
`;
