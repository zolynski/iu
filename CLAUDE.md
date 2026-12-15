# IU programme pages

Deterministic pipeline that builds programme pages for five IU bachelor
programmes from the public iu.de pages, with Claude Code in the loop for the
judgement work. Design: [DESIGN.md](DESIGN.md). Decisions: [docs/adr/](docs/adr/).
The pipeline itself never calls a model API (ADR 0010).

## The loop

```
npm run pipeline -- status [--programme <id>]     # start here: what is missing, stale, failing; what comes next
```

| Step | Who | Command / skill |
|---|---|---|
| fetch | code | `npm run pipeline -- fetch [--refresh]` |
| extract | code | `npm run pipeline -- extract` |
| extract-facts | you | `/extract-facts <programme>` (also `_glossary`) |
| reconcile | code | `npm run pipeline -- reconcile` |
| brief | code | `npm run pipeline -- brief --programme <id>` |
| write-copy | you | `/write-copy <programme>` |
| review-support | a fresh subagent | `/review-support <programme>` |
| render | code | `npm run pipeline -- render` |

Programmes: `soziale-arbeit`, `psychologie`, `betriebswirtschaftslehre`,
`gesundheitsmanagement`, `wirtschaftspsychologie`; glossary: `_glossary`.

## What you may edit

As the agent in the loop you write only:

- `facts/<programme>/agent.json` (extract-facts)
- `drafts/<programme>/<block>.json` (write-copy)
- `verdicts/<programme>/<block>.json` (review-support, written by the review subagent only)

Everything else belongs to code: `sources/`, `facts/*/structured.json`,
`facts/*/derived.json`, `work/`, `out/`. Never hand-edit them; change the code
and re-run the stage instead. Never write a verdict for copy you wrote.

## Rules that every agent step follows

- Never invent a fact. Everything comes from the brief in front of you.
- German, informal and capitalised: Du, Dich, Dir, Dein. Plain words.
- A check is the definition of done: run it until it passes, and report what
  you could not make pass instead of working around the check.

## Code

TypeScript (Node ≥ 22), Zod, vitest. After changing code:

```
npm run typecheck
npm test
```
