# Recipe app

A hobby sandbox for learning Claude Code by building a small front-end/back-end
recipe app. The files supplied to Claude are part of the record, so keep them in git.

`SPEC.md` will define the scope. If it doesn't exist yet, help write it before any code.

## Working agreement
- Do one small step at a time, then stop for review.
- Explain what you're about to change, and why, before editing.
- Don't add dependencies without asking and giving the alternatives.
- Don't build anything that isn't in SPEC.md. Suggest it instead.
- Don't commit. I review and commit myself.
- Put tests in a `tests/` subfolder beside the code they cover, such as `server/tests/`.
- Before calling a slice done, run `npm run check`, `npm run test:e2e` and `npm run audit`. `check` doesn't include the browser tests or the audit.
