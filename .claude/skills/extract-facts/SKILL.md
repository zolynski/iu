---
name: extract-facts
description: Turn the prose of an IU programme page (or the glossary pages) into verified agent facts in facts/<programme>/agent.json, working through the extract briefs until check:facts passes. Use for "/extract-facts <programme>" or when status says extract-facts is pending or stale.
---

# extract-facts

Argument: a programme id (`psychologie`, …) or `_glossary`.

1. Make sure briefs exist and see what is open:
   ```
   npm run pipeline -- extract --programme <id>
   npm run pipeline -- check:facts --programme <id>
   ```
   The check lists pending and stale briefs and any rejected facts.
2. If `facts/<id>/agent.json` does not exist, create it:
   `{ "programme": "<id>", "briefs": {}, "facts": [] }`.
3. For each pending or stale brief, read `work/<id>/extract/<brief>.brief.md`.
   For a stale brief, first remove its facts and its `briefs` entry, then redo it.
   Add facts exactly as the brief describes:
   - One claim per fact. A prospect should care about it: contents, practice,
     careers, recognition, admission, flexibility, start, costs, advice, FAQ
     answers, explanations of terms. Skip slogans, navigation and repetition.
   - `excerpt`: copy the words straight from the unit (whitespace may differ).
     Keep it as short as still states the fact.
   - `value`: the fact as one neutral German sentence. Every number and acronym
     in it must appear in the excerpt.
   - `pointer`: exactly the unit's pointer from the brief.
   - `topic`: the closest of the brief's topics. FAQ answers get `faq`, unless a
     more specific topic fits; blocks still find them by pointer.
   - IDs: `<prefix>.txt.<slug>`, readable and unique.
   Then record `"briefs": { "<brief>": { "briefHash": "<hash from the brief>" } }`,
   or add `"skipped": "<why>"` when the section holds nothing worth extracting.
4. Run `npm run pipeline -- check:facts --programme <id>` and fix every issue.
   Repeat until it prints ✓. Never touch `structured.json` or any other file.
5. Report how many facts per brief, which briefs you skipped and why.

Work brief by brief; a brief is small enough to finish in one pass. When the
check rejects an excerpt, copy it again from the brief rather than retyping it.
