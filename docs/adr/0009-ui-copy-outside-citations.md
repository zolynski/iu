# 9. Fixed UI copy is outside the citation rule and may carry no facts

Date: 2026-12-14 · Status: accepted

## Context

ADR 2 requires every generated sentence to cite facts. The wireframes add text
that cites nothing and should not have to: section headings, CTA labels
("Infomaterial anfordern"), and a returning-visitor greeting ("Schön, dass du
wieder da bist. Noch Fragen offen?"). Run through the validator, all of it
would fail.

## Decision

UI copy is a separate category. The agent does not write it: it lives in the
page-structure config and is written by people. Instead of citations it is
linted: no digits, amounts or dates, and none of the programme's fact values
(names of modules, careers, recognitions). Anything that states something
about the programme is generated copy and must cite.

A CTA's label is UI copy; its target URL is a cited fact.

## Alternatives

- **Have the agent write and cite UI copy too.** A greeting has nothing to cite; forcing a
  citation would attach irrelevant facts to it.
- **Exempt it without a lint.** Facts could slip into headings or labels
  ("In 6 Semestern zum Bachelor") and bypass the citation rule.

## Consequences

- The "never invent a fact" principle holds for all text: generated text is
  cited, fixed text is checked to contain no facts.
- UI copy changes are config changes and need human review.
