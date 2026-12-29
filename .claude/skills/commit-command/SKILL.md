---
name: commit-command
description: Write a git commit command for the current changes, for the user to run
disable-model-invocation: true
---

Write a git command that commits the current changes. Don't run it, and don't
stage anything. The user reviews and commits.

1. Read `git status --short`, `git diff HEAD`, any untracked files, and
   `git log -5` for the message style.
2. Warn about anything that looks secret, unrelated or unfinished, and leave
   it out of the command.
3. Give one copyable block: `git add` with each file named, never `git add .`,
   then `git commit -F -` with a quoted heredoc.
4. Message: a short imperative subject, with the slice and step if there is
   one. Then bullets for what changed, and a paragraph for anything to do
   after updating, such as migrations or reloading tabs.
5. End the message with the co-author line from the session's attribution
   instructions.
