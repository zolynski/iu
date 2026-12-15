# 8. Personalisation is generated as static test variants

Date: 2026-12-14 · Status: accepted

## Context

The wireframes (1e–1i) personalise the programme page by entry signal: none,
a part-time search or campaign, a visitor comparing programmes, a returning
visitor. The signals in the wireframes (search query, session history, a
consented first-party cookie) involve visitor data, and organic search queries
are not available to the site at all. The pages are for testing the variants,
not for live traffic yet.

## Decision

The pipeline generates each variant as its own static page. No variant is
selected at runtime: nothing reads cookies, visitor history, referrers or
campaign parameters. A test index links all pages and variants, and a test bar
on each page switches between them, stating the signal each one fakes.

The always-on "Jetzt bewerben" button is the same on every variant.
A variant changes only the hero line, which section is open, the CTA stage,
and which key facts are emphasised. Values, prices and sources do not change.
Each variant is written and validated like the base page; a variant its
sources don't support is not generated, and the report says why.

## Alternatives

- **Runtime selection from campaign parameters only.** Closest to production
  without visitor data, but needs a client-side selector and a decision on
  campaign naming before anything can be tested.
- **Runtime selection from session and consented cookie, as wireframed.** Needs
  a consent integration and a legal review, and stores visitor data.
- **No personalisation.** Leaves the wireframes' main idea untested.

## Consequences

- Variants can be reviewed and compared without any tracking or consent setup.
- Going live later needs a selection layer and a legal review; the variant
  pages themselves carry over unchanged.
- Comparison variants multiply: 20 ordered pairs within the five programmes.
