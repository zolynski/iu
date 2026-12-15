# Session transcripts

The Claude Code session this project was built in, from the first prompt to
publishing. It ran out of context once, so it is split into two files; the
second starts with the summary written at that point.

| File | Period | What happened |
|---|---|---|
| [1-main-session.md](1-main-session.md) | 14.12. 17:16 – 15.12. 08:44 | Design interview, principles review, wireframes, agent-in-the-loop design, building the pipeline, the loop for all five programmes, test bar, apply button, 1i, standalone pages |
| [2-main-session-continued.md](2-main-session-continued.md) | 15.12. from 08:47 | README, public repository, GitHub Pages, journey picture, these transcripts |

The `.md` files are readable renderings: every user message and every reply
from Claude in full, tool calls and results shortened. The `.jsonl` files next
to them are the raw session logs, including tool output and system reminders.

Not included:

- the review subagents' own logs: each judged sentences from their cited facts,
  with no input from the user; their verdicts are in `verdicts/`;
- a separate session in which the wireframes were edited.

Redacted, in both formats: the user's email address and a section of the
user's global Claude Code instructions with private notes about unrelated
infrastructure. Nothing else was changed.
