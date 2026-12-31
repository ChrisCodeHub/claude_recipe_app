# claude_recipe_app
Test project to see how easy it is to creat an agentic Claude setup to write a recipe app
Intent is to see how far Claude can get, record the various files supplied to Claude to get there#

Since AI is in wide-spread use, a sandbox project to see what works in late 2026/early 2027
This file was written by the human on the loop. not Claude

The sections below were added by Claude.

## What it does

A shared recipe collection for one household, used in a web browser. You can:

- add, view, edit and delete recipes, each with an optional photo and tags
- type ingredients as plain text, such as `200 g plain flour`, and check how the
  app split them into quantity, unit and name
- search by title, ingredient or tag, and filter by tag

There is no login, so don't expose it to the internet. For now it only accepts
connections from the computer it runs on.

It is built with React, Express and SQLite. [SPEC.md](SPEC.md) has the details,
and [LESSONS.md](LESSONS.md) records what was learnt from building it.

## Start it

You need Node.js 26 or later, and npm 11.21.3 or later. In the project folder:

```bash
npm ci
npm run build
npm start
```

Then open <http://127.0.0.1:3000>. Press Ctrl+C in the terminal to stop the app.

After the first time, `npm start` is enough. Run `npm ci` and `npm run build`
again if the code has changed.

## Use it

1. Choose **Add recipe** and fill in the form, with one ingredient and one step
   per line.
2. Choose **Review ingredients**, correct anything that was split wrongly, then
   choose **Save recipe**.
3. Open a recipe from the list to read it. **Edit recipe** changes it, and
   **More** has the photo and delete choices.

### Where recipes are kept

The database is `data/recipes.db`, and the photos are in `data/photos`. The app
creates an empty database the first time it starts. The `data` folder isn't in
git, so to back it up, stop the app and copy the whole folder.

### Add sample recipes

To fill a new copy with 30 example recipes, start the app, then run these in a
second terminal. The first command is only needed once. It downloads the browser
that draws the sample photos.

```bash
npx playwright install chromium
node scripts/add-sample-recipes.ts
```

To delete the samples again, add `--remove` to the second command.

## Work on the code

Run these in two terminals, then open <http://127.0.0.1:5173>:

```bash
npm run dev:server
npm run dev:client
```

Before committing, run the checks. The browser tests need
`npx playwright install chromium` once first.

```bash
npm run check
npm run test:e2e
npm run audit
```
