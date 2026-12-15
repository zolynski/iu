# 4. Commit all source artifacts: HTML, PDFs and images

Date: 2026-12-14 · Status: accepted

## Context

Citations point at snapshots. If the snapshots are not kept, resolving a
citation later means re-fetching a page that may have changed.

## Decision

Commit everything fetched: page HTML, the extracted page JSON, the PDFs, their
per-page text, and the images, each recorded in a manifest with URL, fetch time
and SHA-256.

Data the page echoes about our own request (`props.userAgent`,
`props.cloudfrontViewerCountry`, `props.viewerPhoneCode`) is removed before
storing. The manifest keeps the hash of the bytes as received and of the
stored file.

## Alternatives

- **Extracted JSON and hashes only**, binaries in a gitignored cache. Smaller
  repo; PDFs and images would need re-fetching.
- **Nothing committed.** Citations would not be resolvable offline.

## Consequences

- The repo is self-contained and every citation resolves offline.
- The repo grows by tens of MB and contains IU's own files: page snapshots,
  PDFs and images. For this demo the repository is public by the project
  owner's decision, so these files are redistributed with it.
