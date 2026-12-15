---
name: review-support
description: Independent support review of drafted copy for an IU programme page. Each block's sentences go to a fresh-context subagent that judges, from the cited facts alone, whether they support the sentence, and writes verdicts/<programme>/<block>.json. Use for "/review-support <programme>" or when status says review is missing or incomplete.
---

# review-support

Argument: a programme id.

The writer must not grade its own text. You orchestrate; subagents judge.

1. Generate review items:
   ```
   npm run pipeline -- review-items --programme <id>
   ```
   It lists the blocks with sentences that need a verdict, each in
   `work/<id>/review/<block>.items.json`.
2. Split the blocks into groups of up to six and start one **new
   general-purpose subagent** (Agent tool) per group, in parallel. A subagent
   that never saw the writing is what makes the review independent; grouping
   only saves start-up cost. Give each only this prompt, with its items files
   filled in, and nothing about the briefs, the drafts or the page:

   > For each items file listed below (`<repo>/work/<id>/review/<block>.items.json`),
   > read it. Each item is a German
   > sentence and the facts cited for it. For every item, decide from those
   > facts alone, without outside knowledge, whether they state everything the
   > sentence claims. Paraphrase is fine; any added claim, stronger wording,
   > wrong number, or implication the facts don't carry is "unsupported".
   > For each file, write `<repo>/verdicts/<id>/<block>.json` as
   > `{ "block": "<block>", "verdicts": [ { "sentenceHash": "…", "factsHash": "…", "verdict": "supported" | "unsupported", "reason": "<one line, German or English>" } ] }`,
   > one entry per item, copying both hashes from the item. Edit no other file.
   > Reply with the number of supported and unsupported items per block.

3. Do not edit verdict files yourself, and do not re-ask a subagent to change a
   verdict you disagree with. Run:
   ```
   npm run pipeline -- check:support --programme <id>
   ```
4. Report per block: supported or not, with the reasons for unsupported
   sentences. Those blocks go back to `/write-copy` (the brief shows the
   reasons). When everything is supported, the next step is
   `npm run pipeline -- render --programme <id>`.
