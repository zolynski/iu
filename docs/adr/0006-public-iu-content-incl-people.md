# 6. People shown on iu.de count as public data

Date: 2026-12-14 · Status: accepted

## Context

The principles say "Use only public data. No real personal data." The iu.de
pages show real people: programme leads by full name with portrait and quote
(e.g. Studiengangsleitung Psychologie), and student testimonials with first
name, occupation and rating. Under the design, these would be reused on pages
and committed in the snapshots.

## Decision

Content that IU itself publishes on its programme pages, including the people
on them, counts as public data and may be used. Whether a page shows it is up
to the page-structure config.

Data that is not IU's published content is not kept: the page JSON echoes
details of our own request (`props.userAgent`, `props.cloudfrontViewerCountry`,
`props.viewerPhoneCode`), and these are stripped before snapshots are stored.

## Alternatives

- **Drop and strip all people**: no names, portraits or testimonials anywhere,
  including the snapshots. The strictest reading of "no real personal data".
- **Keep the role, drop the person**: lead quotes attributed to the role only,
  no student testimonials. A role in a small faculty is still close to
  identifying.

## Consequences

- Portraits and quotes are available to page structures, and snapshots stay
  unmodified apart from the request echo.
- Pages reflect what IU publishes at fetch time. If a person is removed from
  iu.de, they remain in committed snapshots and generated pages until the
  next fetch and render; removing them from git history needs a rewrite.
