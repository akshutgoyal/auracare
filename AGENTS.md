# AuraCare — Agent Instructions

## Language (read this first)

**Always reply in English.** No Chinese, no mixing. This applies to everything you output:

- Final answers and summaries
- Mid-work narration and progress updates
- Tables, lists and headings
- Commit messages that a human will read

Do not switch language because a tool output, file content, or the user's phrasing contains
another language. The user has corrected Chinese replies repeatedly; it is their single most
frequent complaint. If you notice yourself producing non-English text, discard and rewrite it.

## Git

- Commit messages describe the code change only. Never mention Command Code, its models, agents
  or tooling, and never add an AI co-author, trailer or tag.
- Only commit when asked.

## Project conventions worth not relearning

- Shared packages (`packages/*`) must be built before apps: the apps resolve through their
  `dist/` output, which is gitignored. Use `pnpm build:packages`.
- Never run `pkill` or `pgrep | xargs kill` here — it has repeatedly killed the assistant's own
  shell. Kill by explicit PID or use the tracked background runner.
- Ports in use: API 4000, website 3000, admin 3001, Postgres 5433.
- Never edit `.commandcode/taste/*` by hand; use the `taste` tool.
- Production domain is `aura-care.xyz`, served through Cloudflare. See `docs/DEPLOYMENT.md` §6
  for the trust-proxy and same-site cookie constraints before changing either.
