# Lessons learnt

From a review of the recipe app in December 2026, after slices 1 to 6.

## What worked

- Being interviewed by Claude to write SPEC.md before any code.
- Building in slices, with tests throughout.
- Reviewing and committing everything myself.
- Simple technology that fits the need, such as SQLite with plain SQL.
- Reviewing the code after `/clear`, so that the discussion didn't colour it.

## What to do differently

### Before coding

- Agree three to five code rules that can be checked. "Cohesion is important"
  is too vague. "Logic that doesn't need React goes in a plain function with a
  unit test" is not.
- Enforce rules with tools where possible, such as ESLint's `complexity` and
  `max-depth`.
- Record why each main choice was made, and what was turned down.
- Sketch the pages before building them, to avoid reworking layouts later.

### For each slice

- Define "done" just before starting, as statements that can be checked.
  Include what happens when things go wrong.
- Agree the steps first. Each does one thing, leaves the app working and
  changes no more than about 300 lines, not counting tests.
- Keep rework and new behaviour in separate steps, with the rework first.
  Tests should still expect the same results after rework.
- Stop for review after every step. If a step is too big or mixed, don't commit
  it. Ask for it to be split.
- Ask for a review guide with each step: reading order, riskiest parts,
  decisions I didn't ask for, and what wasn't tested.

### Across the project

- Review the structure after the second slice, while changes are cheap.
- Get a basic version running for real users early, not in the last slice.
- Set up backups, and practise a restore, before the data matters.
- Let my reading speed set the pace. On the busiest day, 21 commits added about
  6,800 lines, which is too much to review properly.

## Working with Claude

- Give the problem, the reason, the limits and what "done" looks like.
- Ask for the case for and against, not "is this a good idea?"
- Trust evidence, such as test output, over confident explanations.
- Use `/clear` between tasks, and keep decisions in files, not in the chat.
