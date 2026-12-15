# IU programme pages

A pipeline that builds programme pages for five IU bachelor programmes
(Soziale Arbeit, Psychologie, Betriebswirtschaftslehre, Gesundheitsmanagement,
Wirtschaftspsychologie) from the public pages on iu.de.

Code does everything that can be done deterministically: fetching, reading the
structured page data, computing fees, checking, rendering. The judgement work
(reading prose, writing copy, reviewing it) is done by Claude Code working in
this folder, guided by project skills. The pipeline itself never calls a model
API. Every sentence on a page cites the facts it relies on, and every fact
points to the exact place in a fetched source.

## Where things are

| What | Where |
|---|---|
| The five pages | `out/standalone/<programme>/index.html`: the page as a visitor gets it |
| Personalised versions and the test bar | `out/index.html` (test index) and `out/<programme>/*.html` |
| The journey (one picture) | [out/journey.png](out/journey.png), also on the test index; taken from wireframe 1k |
| Personalisation and its reasoning | [Personalisation](#personalisation) below; detail in [DESIGN.md](DESIGN.md) and [ADR 0008](docs/adr/0008-personalisation-as-static-test-variants.md) |
| Pipeline code | `src/` (TypeScript), tests in `tests/` |
| Agent steps | [CLAUDE.md](CLAUDE.md) and `.claude/skills/` (extract-facts, write-copy, review-support) |
| Design and decisions | [DESIGN.md](DESIGN.md), [docs/adr/](docs/adr/) |
| How it was built | Session transcripts in [docs/transcripts/](docs/transcripts/) |

## Quick start: look at the result

Online: **https://zolynski.github.io/iu/** (GitHub Pages serves `out/`; the
workflow in `.github/workflows/pages.yml` redeploys whenever `out/` changes on
`main`).

Locally, with no setup: open `out/index.html` in a browser. Each programme row links
its standalone page and its test pages. On a test page, the dark bar at the
top switches programme and journey; *Mark changes* outlines what differs from
the default page; *Show sources* shows where every sentence and value comes
from (footnotes on mobile, a source column on wide screens).

## Requirements

- Node.js 22 or later
- For the agent steps only: [Claude Code](https://claude.com/claude-code), run in this folder

```bash
npm install
```

## Rebuild the pages from what is committed

All sources, facts, drafts and review verdicts are committed, so rendering
needs neither the network nor Claude:

```bash
npm run pipeline -- render
```

This rewrites `out/` and prints one line per programme.

## How the pipeline works

```
fetch → extract → extract-facts → reconcile → brief → write-copy → review-support → render
code    code      Claude Code      code        code    Claude Code   Claude Code      code
```

| Step | Who | What it does | Command or skill |
|---|---|---|---|
| fetch | code | Downloads the programme pages (Fernstudium and other study models), their Studienablaufplan and Modulhandbuch PDFs, two images, and two glossary pages into `sources/`. URLs are in `src/config/programmes.ts`. | `npm run pipeline -- fetch [--refresh]` |
| extract | code | Reads the JSON embedded in each page into structured facts (modules, ECTS, fees, time models, admission, CTA links) and writes one brief per prose section. | `npm run pipeline -- extract` |
| extract-facts | Claude Code | Turns prose (intro texts, careers, FAQ, glossary) into facts. Each fact must quote its source word for word; `check:facts` rejects it otherwise. | `/extract-facts <programme>` and `/extract-facts _glossary` |
| reconcile | code | Computes derived facts (total cost per time model, with its formula) and lists conflicts between sources. | `npm run pipeline -- reconcile` |
| brief | code | Writes one brief per text block: purpose, length, rules and the only facts the block may use. | `npm run pipeline -- brief --programme <id>` |
| write-copy | Claude Code | Writes each block as sentences that cite fact IDs. `check:copy` rejects numbers or names not in the cited facts, formal "Sie", sensitive claims without a matching fact, and drafts written against an outdated brief. | `/write-copy <programme>` |
| review-support | Claude Code, fresh subagents | A reviewer that did not write the copy sees one sentence and its cited facts at a time and judges whether the facts support it. `check:support` requires a current "supported" verdict for every sentence. | `/review-support <programme>` |
| render | code | Builds the pages, `content.json` and a report per programme. Refuses any block that is missing, failing, unreviewed or stale. | `npm run pipeline -- render` |

Always start with:

```bash
npm run pipeline -- status
```

It shows, per programme, what is missing, stale or failing and which command or
skill comes next. Add `--programme <id>` to look at one programme.

Programme IDs: `soziale-arbeit`, `psychologie`, `betriebswirtschaftslehre`,
`gesundheitsmanagement`, `wirtschaftspsychologie`; the glossary is `_glossary`.

### Running the agent steps

Open Claude Code in this folder and type the skill, for example
`/write-copy psychologie`. The skills tell Claude which command produces its
work list and which check to run until it passes. Claude only writes
`facts/<programme>/agent.json`, `drafts/<programme>/*.json` and, through review
subagents, `verdicts/<programme>/*.json`; everything else is produced by code.

### Refreshing from iu.de

```bash
npm run pipeline -- fetch --refresh
npm run pipeline -- extract
npm run pipeline -- status
```

Every fact, draft and verdict records what it was based on. Whatever changed
on iu.de shows up in `status` as stale, and render refuses it until the
affected facts are re-extracted, the blocks rewritten and reviewed again.

## Output

```
out/index.html                          test index: every page, standalone and test, and the journey
out/journey.png                         the journey picture, copied from docs/journey.png
out/wireframes.html                     the wireframes, copied from docs/wireframes/
out/standalone/<programme>/index.html   the page as a visitor gets it, no test bar
out/<programme>/index.html              test page, default journey (1e)
out/<programme>/teilzeit.html           1f
out/<programme>/vergleich-<other>.html  1g, one per other programme
out/<programme>/wiederkehrend.html      1h
out/<programme>/bewerbung-offen.html    1i
out/<programme>/content.json            all facts and sentences with their sources (CMS-importable)
out/<programme>/report.md               variants generated or not and why, block states, source conflicts, image alt texts
```

## The journey

![Journey: entry points, programme page with personalisation layer, one next step by stage, after](out/journey.png)

How visitors reach a programme page and where they go next (wireframe 1k in
the [wireframes](https://zolynski.github.io/iu/wireframes.html)):

- **Entry:** Google search, paid ads and social, comparison portals, the
  Studienfinder on iu.de, newsletters and Infomaterial emails, or another
  programme page.
- **Programme page:** the same facts for everyone; personalisation picks only
  the hero line, the open section and the call to action.
- **One next step, by stage:** orient → *Infomaterial anfordern*, considering →
  *Beratungsgespräch buchen*, decided → *Bewerben*. "Jetzt bewerben" is always
  there beside the primary button, so nobody who is ready is held back.
- **After:** email sequence, advisory call, application and enrolment; visitors
  return to the page at a later stage (1h, 1i).

Success is the share of visitors who take the step that fits their stage, not
raw lead volume.

## Personalisation

The pages change for five kinds of visitor. All five exist for every programme;
open them from the test bar on any test page.

| Journey | Signal (faked by the test bar) | What changes | Why |
|---|---|---|---|
| 1e Default | none | nothing: short description, "Was Du lernst" open, *Infomaterial anfordern* | Most visitors arrive without a signal and are still orienting. The page leads with what the programme is and asks for the smallest commitment. |
| 1f Search | search or ad for "… studieren neben dem job" | hero line about part-time study, part-time duration and cost in the key facts, "Wie flexibel ist das Studium?" open | The query names the visitor's main doubt: time. Answering it first, with the part-time model and its weekly workload, is more useful than the general intro. Generated only if a source states a part-time model and its workload. |
| 1g Comparing | viewed another of the five programmes in this session | a neutral side-by-side: focus, careers, degree | The visitor is choosing between two programmes. Putting the differences next to each other helps them decide; the page never says which one is "better". |
| 1h Returning | already requested Infomaterial | greeting, "Zulassung & Bewerbung" open, *Beratungsgespräch buchen* | The visitor has oriented already. The next open question is usually admission, and the next step is a conversation, not another brochure. |
| 1i Application open | started an application, not sent | greeting, "Zulassung & Bewerbung" open, *Bewerbung fortsetzen* as the only button | The visitor has decided. One button that takes them back to the application, nothing competing with it. It links to iu.de's general application page, which is enough for this demo. |

Rules every journey follows (wireframe guardrails, [ADR 0008](docs/adr/0008-personalisation-as-static-test-variants.md)):

- **Only presentation changes.** Hero line, which section is open, the CTA
  stage, and which key facts are emphasised. Facts, prices and sources are the
  same for every visitor.
- **The apply button never goes away.** "Jetzt bewerben" is on every page and
  every journey; in 1i it becomes the main button.
- **No pressure.** No countdowns, discounts, promo codes or "nur noch X
  Plätze"; the monthly rate is always shown with the total.
- **No source, no variant.** Each journey's text is written, checked and
  reviewed like the default page. A journey the sources don't support is not
  generated, and the report says why.
- **No visitor data.** The journeys are static test pages; nothing reads
  cookies, history or campaign parameters. The test bar only fakes the signal.
  Choosing a journey live would need consent handling and a legal review first.

## Known limits

- **The review is a strong filter, not proof.** Reviewers judge whether the
  cited facts support a sentence; they disagree on borderline cases, and the
  stricter verdict was followed. *Show sources* is the final check.
- **Conflicts inside prose are not detected.** Reconcile compares structured
  data only. Example: for Teilzeit I, the Psychologie FAQ says up to 25 hours a
  week and the Soziale Arbeit FAQ about 25, while the time-model cards say
  about 30. The pages use the card figures.
- **PDF and image discovery depends on iu.de's page structure.** If IU renames
  "Modulhandbuch" or changes its layout, fetch skips that file instead of
  failing.
- **Admission sentences are shortened.** Some conditions (confirmation of the
  Fachhochschulreife for Waldorf and Berufskolleg graduates, a trial study
  period for applicants without Abitur) are left out of the copy.

## How it was built

The pipeline was built in one Claude Code session, from the first prompt
through the design interview, the build and publishing. The transcripts are in
[docs/transcripts/](docs/transcripts/): a readable version of each part and
the raw session logs.

## Development

```bash
npm run typecheck
npm test
```

To browse `out/` through a local server instead of opening the files directly
(useful for previews that don't follow links between local files):

```bash
python3 -m http.server 8123 --bind 127.0.0.1 --directory out
```

Repository size: `sources/` (about 77 MB) and `out/` (about 77 MB) are
committed on purpose ([ADR 0004](docs/adr/0004-commit-all-source-artifacts.md)),
so every citation can be checked against the exact snapshot it came from.
