# IU programme pages — design

A pipeline that produces programme detail pages (text and images) for five IU
bachelor programmes, using the public pages on iu.de as source. Every sentence
on a generated page can be traced back to the source it came from.

Status: agreed design, not yet implemented. Decisions with alternatives that
were considered are recorded in [`docs/adr/`](docs/adr/).

## Principles

The pages follow these principles; each maps to a mechanism in the pipeline.

| Principle | Where it is enforced |
|---|---|
| We never invent a fact. Every claim on a page can be traced to a source. | Structured facts read by code; agent facts verified against their excerpt (`check:facts`); derived facts with formula; lexical checks (`check:copy`) and an independent support review (`check:support`) per sentence; review mode (render); fixed UI copy may carry no facts ([ADR 0009](docs/adr/0009-ui-copy-outside-citations.md)) |
| We speak to prospects in German, informally (Du), in plain words. | Rules in every write brief; "Sie" lint (`check:copy`); glossary source so terms can be explained with a citation |
| Every page has one clear next step. | Each page and variant has exactly one primary CTA, chosen by journey stage; renderer refuses zero or several. Beside it, an outlined "Jetzt bewerben" button that is the same on every page and variant |
| Personalisation helps the visitor decide. It never pressures or misleads. | Variants change only hero line, open section and CTA stage, never values; each is generated and validated like the base page ([ADR 0008](docs/adr/0008-personalisation-as-static-test-variants.md)). No promo codes, discounts or countdowns; monthly rate always shown with total |
| Use only public data. No real personal data. | Sources are public iu.de pages and their linked PDFs only; data about our own requests is stripped from snapshots ([ADR 0006](docs/adr/0006-public-iu-content-incl-people.md)) |

## Scope

| Programme | Degree | Primary source (Fernstudium) |
|---|---|---|
| Soziale Arbeit | B.A. | https://www.iu.de/bachelor/soziale-arbeit/fernstudium/ |
| Psychologie | B.Sc. | https://www.iu.de/bachelor/psychologie/fernstudium/180-ects-de/ |
| Betriebswirtschaftslehre | B.A. | https://www.iu.de/bachelor/betriebswirtschaftslehre/fernstudium/180-ects-de/ |
| Gesundheitsmanagement | B.A. | https://www.iu.de/bachelor/gesundheitsmanagement/fernstudium/ |
| Wirtschaftspsychologie | B.Sc. | https://www.iu.de/bachelor/wirtschaftspsychologie/fernstudium/180-ects-de/ |

- **One page per programme**, plus personalisation variants of it as static
  test pages. The Fernstudium 180-ECTS variant is the primary source for
  facts, curriculum and fees. Other study models (Duales Studium, Duales
  myStudium, virtuell) appear under the Studienmodell key fact with their own
  cited facts.
- **German only.** Sources are German; copy stays in the source language so
  citations point at text in the same language.
- The rest of the catalogue is out of scope.

## Outputs

1. **Content model JSON** per programme: typed (Zod), independent of page
   structure, every fact and sentence carrying its sources. CMS-importable.
2. **Static HTML pages** per programme, the base page and its variants,
   rendered from the content model through the page-structure config
   (wireframe 1a). Clean, neutral design; no attempt at IU's brand. Two kinds:
   - **Standalone page**, one per programme: the default (non-personalised)
     page as a visitor would get it, with no test bar, no review mode, no
     change markers and no script. Self-contained folder with its own images.
   - **Test pages**: the base page and every variant, each with the test bar
     and review mode. A test index links every page, standalone and test.
3. **Report** per programme: source conflicts, validation results, stale data.

## Sources

The iu.de programme pages are an Inertia.js app backed by the Storyblok CMS.
Each page embeds its full data as JSON in
`<script data-page="app" type="application/json">`, including:

- `props.productData`: the structured product record. Semesters → modules →
  courses with ECTS, `pricing` per time model, `admission_requirements`,
  `additional_costs`, `study_starts`, `attachments` (PDF links), `zfu`.
- `props.page.content.body`: the Storyblok story (sections, rich text, images,
  accordions/FAQ, testimonials, career cards).
- Top-level conveniences: `degree`, `ects`, `semesters`, `timeModelsInMonths`,
  `price`/`strikePrice`/`lowestPrice`.

No HTML scraping is needed; see [ADR 0001](docs/adr/0001-read-embedded-page-json.md).

Read for each programme:

1. The Fernstudium page JSON (primary).
2. The other study-model pages' JSON (for "Studienmodelle").
3. The linked Studienablaufplan and Modulhandbuch PDFs (Cloudinary), for
   module descriptions and cross-checking the curriculum.
4. A **glossary source** for terms the pages need to explain in plain words
   (ECTS, ZFU, Wahlpflicht, staatlich anerkannt, Zeitmodell, …). iu.de has no
   glossary page of its own, so it is two IU pages: the Fernstudium FAQ
   (https://www.iu.de/fernstudium/faq/, including its "Glossar" section) and
   the accreditation page (https://www.iu.de/hochschule/qualitaet/akkreditierung/).
   They are stored under `sources/_glossary/`, extracted by the agent like any
   prose, and their facts (`gl.txt.*`) are available to every programme.
   Workload per ECTS point comes from the Modulhandbuch instead (a derived
   fact: 150 h for 5 ECTS, so 30 h per point).

robots.txt on www.iu.de disallows `*.pdf` there; the PDFs are served from
res.cloudinary.com and are not covered by it. Fetching is polite: sequential,
identified user agent, no retries in a loop.

## Pipeline

A deterministic pipeline with **Claude Code in the loop**. The repo makes no
Anthropic API calls and has no SDK dependency
([ADR 0010](docs/adr/0010-agent-in-the-loop-no-api-calls.md)). Code does
everything that can be done mechanically and checks everything the agent
produces; Claude Code, run by a person in a session, does the judgement work:
extracting facts from unstructured text, writing copy, and reviewing it.

Agent work is files, not calls. Code writes a **brief**, the agent writes a
**draft** (or facts, or verdicts), code **checks** it. Agent output is
committed, so rendering needs no AI and the same commit always renders the same
pages.

| # | Step | Who | Reads | Writes | Gate |
|---|---|---|---|---|---|
| 1 | fetch | code | URLs | `sources/` | — |
| 2 | extract | code | `productData` and top-level page props | `facts/<p>/structured.json` | Zod schema |
| 3 | extract-facts | agent (`/extract-facts`) | briefs over rich text, PDF pages, glossary | `facts/<p>/agent.json` | `check:facts` |
| 4 | reconcile | code | all facts | `facts/<p>/derived.json`, report | — (conflicts reported) |
| 5 | brief | code | facts, structure config, variants | `work/<p>/write/<block>.brief.md` | — |
| 6 | write-copy | agent (`/write-copy`) | briefs | `drafts/<p>/<block>.json` | `check:copy` |
| 7 | review-support | agent, fresh subagent (`/review-support`) | review items | `verdicts/<p>/<block>.json` | `check:support` |
| 8 | render | code | facts, drafts, verdicts, structure | `out/` | refuses anything failing or stale |

Briefs and review items live in `work/`, which is gitignored: code regenerates
them from committed files, and their hashes are recorded in what the agent
writes.

`npm run pipeline -- status` shows, per programme and block, what is done,
missing, stale or failing, and which command or skill comes next. It is what
the agent starts from.

### fetch (code)

Downloads page HTML, the PDFs, and the images the pages will reuse: the hero
image and the first career image of the primary page, which are the two the
1a structure shows. Every file
is stored with its URL, fetch time and SHA-256. **All of it is committed**
(HTML, PDFs, images): see [ADR 0004](docs/adr/0004-commit-all-source-artifacts.md).

Before anything is stored, data the page echoes about our own request is
removed from the HTML and the JSON: `props.userAgent`,
`props.cloudfrontViewerCountry`, `props.viewerPhoneCode`. The SHA-256 in the
manifest is of the bytes as received; a second hash covers the stored file.

```
sources/<programme>/
  manifest.json              # url, fetchedAt, sha256, contentType per file
  pages/<variant>.html
  pages/<variant>.json       # the extracted data-page JSON, pretty-printed
  pdfs/studienablaufplan.pdf
  pdfs/modulhandbuch.pdf
  pdfs/<name>.pages.json     # per-page extracted text
  images/<name>.<ext>
```

### Facts

A fact is the unit of citation:

```ts
{
  id: "psy.fee.tier.48",          // stable, readable
  value: { months: 48, monthlyRate: 344, currency: "EUR" },
  source: {
    url: "https://www.iu.de/bachelor/psychologie/fernstudium/180-ects-de/",
    file: "sources/psychologie/pages/fernstudium.json",
    pointer: "/props/productData/pricing/1",   // JSON pointer, or
    // page: 12,                                // PDF page (1-based)
    fetchedAt: "2026-12-14T…",
    excerpt: "…"                                // original text/value
  },
  by: "code"                       // or "agent"
}
```

There are three kinds, and one citation mechanism covers all of them:

- **Structured facts** (code, step 2): modules and ECTS per semester, fee tiers,
  additional costs, admission requirements, study starts, ZFU number, degree,
  attachments. Read straight from `productData`, so numbers are never
  transcribed by hand. The Modulhandbuch has a regular per-course layout
  ("Kurscode", "Beschreibung des Kurses"), so its course descriptions are
  structured facts too (`<p>.mhb.<coursecode>`, cited by PDF page).
- **Agent facts** (Claude Code, step 3): everything that only exists as prose:
  Storyblok rich text (intro, career cards, Anerkennung and Approbation blocks,
  FAQ) and the glossary pages. The agent gets a brief per source
  section and returns facts, each with a verbatim `excerpt` and its location.
  `check:facts` verifies every one:
  - the excerpt appears at the stated pointer or PDF page (after normalising
    whitespace, soft hyphens and HTML entities);
  - every number, date and proper name in `value` appears in the excerpt;
  - IDs are unique and use the programme's prefix;
  - the agent never touches `structured.json`.

  An agent fact that fails is rejected; the agent cannot cite a source that
  doesn't say it.
- **Derived facts** (code, step 4): computed values such as the total cost of a
  time model. They carry their inputs and formula instead of a location; review
  mode shows the calculation ([ADR 0007](docs/adr/0007-derived-facts.md)).

  ```ts
  {
    id: "psy.fee.total.48",
    value: { amount: 17211, currency: "EUR" },
    derivedFrom: ["psy.fee.tier.48", "psy.fee.graduation"],
    formula: "monthlyRate × months + graduationFee"
  }
  ```

  The total-cost formula is checked against the source rather than assumed:
  the page's `monthlyRateDiscounted` equals (monthlyRate × months + graduation
  fee − voucher discount) / months for every Psychologie tier (e.g. (399 × 36 +
  699 − 1444) / 36 = 378.31). Reconcile repeats this check per programme and
  reports a mismatch instead of publishing a total.

### reconcile (code)

Cross-checks overlapping facts (course titles: page JSON vs Studienablaufplan;
degree across study models; the fee formula). The Studienablaufplan's table
layout does not survive text extraction, so courses are compared by title
only, not by ECTS. **Page JSON
wins** for anything displayed; every disagreement goes into the report and is
visible in review mode. The pipeline does not stop on a conflict. See
[ADR 0003](docs/adr/0003-page-json-wins-conflicts.md).

### brief (code)

For every narrative block of every page and variant (hero description, Was du
lernst, Berufsaussichten, FAQ answers, variant hero lines, …) code writes a
self-contained brief:

- the block's purpose and length;
- the facts it may use, with IDs, values and excerpts, chosen by code from a
  block → fact mapping in the structure config;
- the rules: German, informal "Du" (capitalised, as on iu.de), plain words,
  short sentences; every sentence cites the fact IDs it relies on; a term a
  prospect may not know is explained only with its glossary fact, otherwise
  left unexplained;
- reasons from earlier failed checks or verdicts, if any;
- the target path, the output schema, and the check command.

A brief's hash covers its facts and its rules version. Tabular content
(modules per semester, fee tiers, start dates, key facts) gets no brief: it is
rendered straight from facts.

### write-copy (agent)

The agent reads a brief and writes a draft:

```json
{
  "block": "psychologie/default/was-du-lernst",
  "briefHash": "…",
  "sentences": [
    { "text": "Im ersten Semester lernst du …", "facts": ["psy.sem1.course.1", "psy.sem1.course.3"] }
  ]
}
```

then runs `check:copy` and fixes the draft until it passes. `check:copy`
verifies ([ADR 0002](docs/adr/0002-sentence-level-checked-citations.md)):

- every sentence cites at least one fact, and every cited ID exists in the
  brief's fact list;
- every number, date, amount and proper name in the sentence is present in the
  cited facts' values or excerpts;
- no claim from a list of sensitive topics (state recognition, Approbation,
  accreditation) appears without a citation to the fact that states it;
- no formal address ("Sie", "Ihr", "Ihnen" as address forms);
- `briefHash` matches the current brief.

### review-support (agent, separate pass)

The lexical checks cannot tell whether a sentence says more than its facts
("qualifiziert für die Approbation" citing a real Approbation fact). That
judgement is a separate review pass. Code writes **review items**, one per
sentence, containing only the sentence and its cited facts: no brief, no
neighbouring sentences. The `/review-support` skill hands them to a
**fresh-context subagent** (one per group of up to six blocks), which records a
verdict per sentence:

```json
{ "sentenceHash": "…", "verdict": "unsupported", "reason": "Facts say the programme prepares for a Master; they don't mention Approbation." }
```

`check:support` verifies that every sentence of every draft has a verdict for
its current hash. An `unsupported` verdict sends the block back to write-copy
with the reason in its brief. The writer never grades its own text.

**UI copy** (section headings, CTA labels, the returning-visitor greeting) is
not written by the agent and not cited. It lives in the structure config, is
written by people, and is linted instead: no digits, no amounts or dates, no
programme facts ([ADR 0009](docs/adr/0009-ui-copy-outside-citations.md)).

### Staleness

A draft records the brief hash it was written against; a verdict records the
sentence hash and the hashes of its cited facts. After a re-fetch, anything
whose inputs changed is **stale**: render refuses it, and `status` and `brief`
list exactly which blocks need rewriting or re-reviewing. Copy written against
old facts is never rendered.

### render (code)


Content model + page-structure config → static HTML.

- A **page structure** is a config file: an ordered list of sections, each
  naming the content blocks it shows. The content model knows nothing about
  structure ([ADR 0005](docs/adr/0005-structure-agnostic-content-model.md)).
- **One clear next step**: each page and variant has exactly one primary call
  to action. Its target URL is a cited fact; its label is UI copy. The same
  CTA may repeat (sticky bar); a second, different primary CTA is refused.
  Other links (study models, PDFs, sources) are styled as secondary.
- **Always-on apply button**: under the primary CTA, every page and variant
  shows an outlined "Jetzt bewerben" button, and the sticky bar repeats both
  with short labels ("Bewerben", "Infomaterial →"). It does not count as a
  second primary CTA: it never changes with the journey stage, and variants
  may not move or restyle it. Its target is the cited fact `<p>.cta.bewerben`
  (iu.de's online application). At the stage "decided" it would become the
  primary CTA instead of appearing twice; variant `bewerbung-offen` (1i) is
  that stage.
- **Test bar** above every generated page, styled apart from the page and
  written in English because it is tooling, not end-user copy. It switches
  programme and journey (1e–1i, with the programme "viewed before" for 1g),
  states the signal each journey fakes, and holds two toggles: *Mark changes*
  outlines the slots that differ from the default page, *Show sources* is
  review mode. Toggle state travels in the URL (`?sources=1&changes=1`), so it
  survives switching. Switching programme keeps the journey where that
  programme has it, else opens its default page.
- **Review mode**, off by default, switched in the test bar. On mobile it shows a footnote marker
  after each sentence and table value; tapping one shows the source (URL,
  pointer or PDF page, excerpt, fetch date). On desktop it opens the source
  rail from wireframe 1d: sources in a column beside the content, hovering a
  claim highlights its source.
- Each page ends with links to the other study models and the PDFs, and the
  "Stand" date. Sources are listed only in review mode, not as a list at the
  end of the page.

#### Page structure: wireframe 1a

The one structure that ships, from `Programme Page Wireframes.html`, option 1a
("Facts first"). Mobile-first; desktop widens it and adds the 1d rail in review
mode. Options 1b–1d are not built.

1. **Hero**: "Bachelor · <degree>", programme name, hero image (rendered in
   black and white, as wireframed), short description (generated, cited).
2. **Key facts**: Abschluss, Dauer, ECTS, Studienmodell, Start, Kosten. Start
   is a one-line narrative block (`start`), since the source states it only
   in prose.
   Kosten is the monthly rate *with* total and duration of the default time
   model (Vollzeit), e.g. "399 €/Monat · gesamt 15.063 € · 36 Monate", never a
   lone "ab … €/Monat".
3. **Primary CTA**, repeated in a sticky bar with the programme name.
4. **Accordion sections**, in this order: Was du lernst · Module pro Semester ·
   Berufsaussichten · Zulassung · Kosten & Förderung · Häufige Fragen.
   - Programme-specific blocks go where they answer the visitor's question:
     staatliche Anerkennung (Soziale Arbeit) and Approbation (Psychologie)
     under Berufsaussichten; other study models under the Studienmodell fact.
   - Kosten & Förderung holds all time models side by side with totals, and
     only funding information the sources state.
   - Häufige Fragen appears only where the source has an FAQ (Soziale Arbeit,
     Psychologie).
5. **Quellen** line with the "Stand" date.

#### Variants (wireframes 1e–1i)

Personalisation is produced as **static test pages**, one file per variant,
for evaluating the variants side by side. Nothing reads cookies, visitor
history or any other visitor data; a variant is chosen by opening its file or
through the test bar, which fakes the journey's signal
([ADR 0008](docs/adr/0008-personalisation-as-static-test-variants.md)).

A variant may change only three slots: hero line, which section is open, and
the CTA stage (plus which key facts are emphasised, e.g. part-time duration).
Values, prices, sources and the apply button never change. Each variant goes through brief, write-copy,
the checks and review like the base page; if its sources don't support it, it is not
generated and the report says why.

| Variant | Wireframe | Hero line | Open section | CTA (stage) |
|---|---|---|---|---|
| `default` | 1e | short description | Was du lernst | Infomaterial anfordern (orient) |
| `teilzeit` | 1f | part-time fit, only if a source states a part-time model and its workload | Wie flexibel ist das Studium? | Infomaterial anfordern (orient) |
| `vergleich-<other>` | 1g | short description, plus a neutral side-by-side with one of the other four programmes (focus, careers, degree), no "better" pick | comparison | Infomaterial anfordern (orient) |
| `wiederkehrend` | 1h | UI copy greeting ("Schön, dass Du wieder da bist. Noch Fragen offen?") | Zulassung & Bewerbung | Beratungsgespräch buchen (considering), apply button beside it |
| `bewerbung-offen` | 1i | UI copy greeting ("Deine Bewerbung ist noch offen. Mach dort weiter, wo Du aufgehört hast.") | Zulassung & Bewerbung | Bewerbung fortsetzen (decided), the only button: no Infomaterial, no second apply button |

The CTA targets for each stage (Infomaterial form, advice booking,
application) are facts from the page data. For 1i, "Bewerbung fortsetzen"
links to iu.de's general application page (`<p>.cta.bewerben`), the only
apply link in the sources; that is enough for the demo. A link that resumes a
started application would be a new cited fact.

## Content rules

- **Fees** are shown with a "Stand: <fetch date>" line and their source.
  Campaign codes and discounted or strike-through prices are excluded: they
  expire within days (WINTER26 on 17.12.2026, SOZIAL26PLUS on 05.01.2027).
  Regular (undiscounted) rates only.
- **No price anchoring**: all time models are shown side by side, each with
  monthly rate, duration, weekly workload and total cost (a derived fact). No
  lone "ab … €/Monat" headline, which anchors on the longest, most expensive
  model; where a single price appears (hero key facts), it is a monthly rate
  with its total and duration.
- **Images** are reused from the source only, no generated imagery: hero
  illustration, Studiengangsleitung portraits, career photos. Seals, employer
  logos, brochure previews and promo graphics are dropped. Alt text comes from
  the source where it exists and is flagged in the report where it doesn't.
  AI-generated source images keep their "AI-generated" label.
- **People** shown on iu.de (Studiengangsleitung names, portraits and quotes;
  student testimonials) count as public data and may be used; whether a page
  shows them is up to its structure config
  ([ADR 0006](docs/adr/0006-public-iu-content-incl-people.md)).
- Programme-specific blocks are kept where the source has them: staatliche
  Anerkennung (Soziale Arbeit), Approbation/Psychotherapie (Psychologie), FAQ
  (Soziale Arbeit, Psychologie).

## Stack

- TypeScript on Node, Zod for the fact table, drafts, verdicts and content
  model.
- No Anthropic SDK and no API key: the pipeline never calls a model.
- A PDF text extractor that yields per-page text.
- Vitest for extractors and the checks; `tsc --noEmit` for types.
- Claude Code as the agent, driven by the repo's `CLAUDE.md` and three project
  skills:

  ```
  CLAUDE.md                              # the loop, which files the agent owns, never edit code-owned files
  .claude/skills/extract-facts/SKILL.md  # brief → facts/<p>/agent.json → check:facts until green
  .claude/skills/write-copy/SKILL.md     # brief → drafts/<p>/<block>.json → check:copy until green
  .claude/skills/review-support/SKILL.md # review items → fresh subagent → verdicts → check:support
  ```

  The agent writes only `facts/*/agent.json`, `drafts/` and `verdicts/`. All
  other paths belong to code.

## CLI

Code steps, all deterministic:

```
npm run pipeline -- status [--programme <p>]   # what is done, missing, stale, failing; what comes next
npm run pipeline -- fetch [--refresh]          # download sources
npm run pipeline -- extract                    # structured facts + extract-facts briefs
npm run pipeline -- check:facts                # verify agent facts against their excerpts
npm run pipeline -- reconcile                  # derived facts, conflicts
npm run pipeline -- brief                      # write-copy briefs, incl. stale blocks
npm run pipeline -- check:copy                 # lexical, voice and hash checks on drafts
npm run pipeline -- review-items               # one item per sentence for the review pass
npm run pipeline -- check:support              # every sentence has a current "supported" verdict
npm run pipeline -- render                     # HTML, content.json, report
```

Every command takes `--programme <p>`. In Claude Code, `/extract-facts
psychologie`, `/write-copy psychologie` and `/review-support psychologie` run
the agent steps.

Output:

```
out/index.html                          # test index: every page and variant
out/<programme>/content.json
out/<programme>/index.html              # variant "default"
out/<programme>/<variant>.html          # teilzeit, vergleich-<other>, wiederkehrend, bewerbung-offen
out/<programme>/assets/…
out/<programme>/report.md
out/standalone/<programme>/index.html   # default page without test chrome
out/standalone/<programme>/assets/…
```

## Open

- **Comparison pairs** (`vergleich-<other>`): all 20 ordered pairs within the
  five programmes are generated unless narrowed down. Programmes outside the
  five get no comparison.
- **Live personalisation**: signal detection (campaign parameters, session,
  consent) is out of scope while variants are test pages; legal review comes
  with it.
