# 3. On source conflicts the page JSON wins, and the conflict is reported

Date: 2026-12-14 · Status: accepted

## Context

The same facts appear in more than one source: the curriculum is in the page
JSON, the Studienablaufplan and the Modulhandbuch; ECTS and duration appear on
several study-model pages. They can disagree, e.g. when a PDF is older than the
page.

## Decision

For displayed facts the live page's product data is authoritative. Every
disagreement is written to the programme's report and shown in review mode.
The build continues.

## Alternatives

- **Fail the build on any conflict.** Safest, but one stale PDF blocks a page
  until someone writes an override.
- **PDF wins for curriculum.** The Modulhandbuch is the formal document, but
  the page is what applicants see and is updated more often.

## Consequences

- Pages match what iu.de currently shows.
- Conflicts are surfaced, not resolved: someone has to read the report.
