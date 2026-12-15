# 5. The content model is independent of page structure

Date: 2026-12-14 · Status: accepted

## Context

The final page structure is not decided yet; candidate structures will be
supplied later. The pipeline should not wait for them.

## Decision

The content model describes what a programme is (facts, cited copy blocks,
images), not how a page is laid out. A page structure is a config file: an
ordered list of sections naming the content blocks each shows. One provisional
structure ships so the pipeline runs end to end.

## Alternatives

- **Build up to JSON and wait for structures.** Avoids a throwaway structure,
  but nothing can be looked at until they arrive.
- **Hard-code one structure in templates.** Each new structure would mean
  template rewrites.

## Consequences

- New structures are config, not code, as long as they use existing content
  blocks. A structure needing a new kind of block needs a new block in the
  model and the writer.
