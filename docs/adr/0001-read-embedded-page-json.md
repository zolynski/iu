# 1. Read the embedded page JSON instead of scraping HTML

Date: 2026-12-14 · Status: accepted

## Context

The iu.de programme pages are an Inertia.js app backed by Storyblok. Each page
embeds its full data in `<script data-page="app" type="application/json">`:
the structured product record (`props.productData`: semesters, modules, ECTS,
pricing, admission, attachments) and the CMS story (`props.page.content`).

## Decision

Extract from that JSON. Cite facts by JSON pointer into a stored snapshot.

## Alternatives

- **Scrape the rendered HTML with selectors.** Breaks on any markup change,
  loses structure (tables flattened), and citations by CSS selector are fragile.
- **Headless browser.** Not needed: the content is server-rendered and the data
  is already in the document.

## Consequences

- Extraction is precise and citations are stable (`/props/productData/pricing/1`).
- Coupled to IU's internal data shape, which can change without notice. The
  extractor validates the shape with Zod and fails loudly rather than
  producing partial pages.
