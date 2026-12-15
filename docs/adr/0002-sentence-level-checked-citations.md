# 2. Every generated sentence cites facts, and the citations are machine-checked

Date: 2026-12-14 · Status: accepted

## Context

Copy is rewritten by Claude rather than copied, but every piece of information
on a page must be traceable to its source. A university page makes claims with
legal weight (state recognition, Approbation, accreditation, fees).

## Decision

Claude Code receives a brief with the block's facts and their IDs and writes
a draft in which each sentence lists the fact IDs it relies on. `check:copy`
rejects a sentence that cites nothing, cites an ID outside the brief, or
contains a number, date, amount or proper name not present in its cited facts.
The agent fixes the draft until the check passes. Render refuses any block
that does not pass. Uncited text never reaches a page.

On top of the lexical checks, a separate review pass judges whether the cited
facts state everything each sentence claims. It runs in a fresh-context
subagent that sees only the sentence and its cited facts, and records a
verdict per sentence hash. An "unsupported" verdict sends the block back to
the writer with the reason; render requires a current "supported" verdict for
every sentence.

## Alternatives

- **IDs attached but not checked.** Cheaper, but a sentence could cite a fact
  and still state something else.
- **Only factual claims must cite.** Freer copy, but "every information
  traceable" becomes a judgement call per sentence.
- **Claude's native document citations.** Needs API calls, which the pipeline
  does not make (ADR 0010), and would need a second mechanism for
  JSON-pointer sources.

## Consequences

- Copy is constrained to what the sources say; marketing flourishes without a
  factual basis are dropped.
- The numeric/name check is lexical: it catches drifted numbers and invented
  names, not paraphrases that change meaning. The review pass covers those.
  It is itself a model judgement, and code cannot prove the reviewer had a
  fresh context, so review mode stays the final check.
