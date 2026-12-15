# 10. Claude Code in the loop; the pipeline makes no API calls

Date: 2026-12-14 · Status: accepted

## Context

The pipeline needs AI for three things: reading facts out of prose (rich
text, PDFs, glossary), writing the copy, and judging whether a sentence says
more than its facts. The pipeline itself is to be free of API calls for now;
the work is done by a person running Claude Code in the repo.

## Decision

The pipeline is deterministic code. Wherever judgement is needed, code writes
a self-contained brief, Claude Code writes a file, and code checks that file:

| Agent step | Skill | Writes | Checked by |
|---|---|---|---|
| Facts from prose | `/extract-facts` | `facts/<p>/agent.json` | `check:facts`: verbatim excerpt found at the stated location; numbers and names in the value appear in the excerpt |
| Copy | `/write-copy` | `drafts/<p>/<block>.json` | `check:copy`: citations, numbers/names, sensitive topics, "Du", brief hash |
| Support review | `/review-support` (fresh subagent) | `verdicts/<p>/<block>.json` | `check:support`: a current "supported" verdict per sentence |

Structured data (`productData`: modules, ECTS, fees, starts, admission) is
extracted by code only, so numbers are never transcribed by the agent.

Agent output is committed. Drafts and verdicts record the hashes of their
inputs; when a re-fetch changes those, the block is stale and render refuses
it until it is rewritten and reviewed again. `npm run pipeline -- status`
tells the agent what to do next. `CLAUDE.md` and three project skills describe
the loop; the agent writes only `facts/*/agent.json`, `drafts/` and `verdicts/`.

## Alternatives

- **API calls from the pipeline.** Fully automatic and
  re-runnable unattended, but needs credentials, costs per run, and puts the
  model inside the build.
- **Agent extracts everything**, including structured data. Simpler code, but
  numbers transcribed by a model where code can read them exactly.
- **Human support review instead of an agent pass.** Strongest guarantee,
  hundreds of sentences of reviewing.
- **One orchestrating skill** instead of three. Fewer entry points, but one
  long session doing extraction, writing and review, with the writer close to
  its own reviewer.

## Consequences

- The repo has no API key, no SDK dependency, and no model costs; a commit
  renders the same pages every time.
- Producing or refreshing copy needs a person running Claude Code. Nothing
  regenerates unattended.
- Every agent output passes a code check before it can be rendered. What code
  cannot check is that the review subagent really saw only the review items;
  that rests on the skill, and review mode stays the final check.
- Switching the agent steps back to API calls later means replacing the
  skills with a runner that writes the same files. Briefs, checks and render
  stay as they are.
