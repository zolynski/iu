# 7. Computed values are derived facts with inputs and formula

Date: 2026-12-14 · Status: accepted

## Context

To present fees without anchoring on "ab … €/Monat", each time model is shown
with its total cost. No source states that total; it is monthly rate × months
plus the graduation fee. Under ADR 2 an uncited number cannot reach a page.

## Decision

A derived fact carries the IDs of its input facts and the formula instead of a
source location. It is cited like any other fact; review mode shows the
calculation. Reconcile checks each formula against the source where the source
allows it (the page's `monthlyRateDiscounted` reproduces from monthly rate,
months, graduation fee and voucher discount) and reports a mismatch instead of
publishing the value.

## Alternatives

- **Show only source values**: no totals; the page falls back to monthly
  rates, which is the anchoring the principles rule out.
- **Let the writer compute**: numbers in copy that no fact holds; the
  validator would reject them, or would have to stop checking numbers.

## Consequences

- Totals and similar values are traceable to their inputs.
- A formula is our interpretation of IU's pricing. The reconcile check proves
  it only where the source exposes a second figure to compare against.
