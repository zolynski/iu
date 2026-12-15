---
name: write-copy
description: Write the narrative copy blocks of an IU programme page as cited drafts in drafts/<programme>/, from the write briefs, until check:copy passes. Use for "/write-copy <programme>" or when status says copy is missing, stale or failing.
---

# write-copy

Argument: a programme id.

1. Generate briefs and see what is open:
   ```
   npm run pipeline -- brief --programme <id>
   npm run pipeline -- check:copy --programme <id>
   ```
   `brief` refuses while agent facts are incomplete: run `/extract-facts` first.
2. For every block that is missing, stale, invalid or failing, read
   `work/<id>/write/<block>.brief.md` and write `drafts/<id>/<block>.json` exactly
   as the brief's Output section shows, with its `briefHash`. If the brief lists
   "Problems with the current draft", including review verdicts, fix those.
3. Writing:
   - Follow the purpose and length in the brief. The reader is a prospect deciding
     whether to apply: concrete, friendly, no marketing superlatives.
   - Du, Dich, Dir, Dein, capitalised. Never "Sie".
   - Each sentence cites the facts it relies on, and says nothing they don't.
     If something you'd like to say has no fact, leave it out.
   - Prefer fewer, well-supported sentences over many thin ones.
4. Run `npm run pipeline -- check:copy --programme <id>` and fix until every
   block passes. Don't weaken a sentence's citations to get past the check:
   rewrite the sentence.
5. Do not write verdicts. When copy passes, the next step is `/review-support`.
