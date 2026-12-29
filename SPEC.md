# Recipe app: specification

Status: reviewed by human in the loop.  The claude assumptions were marked  **(assumed)** and these markers removed. Extra lines added

## Purpose

A shared recipe collection for one household, used from browsers on the home network.
The project is also a sandbox for learning Claude Code, so it is built in small, reviewable slices.

## Users and access

- Everyone in the household shares one collection.
- There is no login. Anyone on the network can view, add, edit and delete any recipe.
- The app must not be exposed to the internet.
- If two people edit the same recipe at once, the last save wins.

## Version 1 features

### Manage recipes

- Add, view, edit and delete recipes.
- Deleting asks for confirmation and is permanent.  The delete should be similar to an S3 busket delete and expects the user to write `permanently delete` in a pop-up

### Ingredients: typed as text, then parsed

- The user types or pastes one ingredient per line, such as `200 g plain flour`.
- The app splits each line into quantity, unit and name, and shows the result for correction before saving.
- Recognised units: g, kg, ml, l, tsp, tbsp. Common spellings such as `grams` and `tablespoons` also work.
- A recognised unit can touch the number, so `200g flour` is the same as `200 g flour`.
- The word `of` is dropped straight after a recognised unit, so `2 tbsp of sugar` has the name `sugar`.
- Likely typos in units, such as `tbps`, get a suggested correction on the review screen. Ingredient names are not spell-checked.
- A line with a number but no unit is a count, such as `2 eggs`.
- Quantities can be whole numbers, decimals or fractions, such as `1.5`, `1/2`, `½` and `1 1/2`. They are stored as decimals, so `1/3` becomes `0.333`, and the original line is what recipes display.
- A range, such as `2-3 carrots` or `2 to 3 carrots`, is treated as unparsed, because only one quantity can be stored.
- A number that seems to have a space in its thousands, such as `1 000 g flour`, is treated as unparsed. `1 400g tin tomatoes` is still a count of 1.
- A line that can't be parsed, such as `salt to taste`, is kept with the whole text as its name. It never blocks saving.
- The parser has a list of known but unsupported units: cup, oz, lb, fl oz and pint. A line using one, such as `2 cups flour`, is not converted. It is treated as unparsed, so `cups flour` is never saved as an ingredient name.
- Any other word after a number is part of the name, so `2 cloves garlic` is a count of 2 with the name `cloves garlic`.
- The original line is always kept exactly as typed. Corrections change only the quantity, unit and name.
- When a recipe is edited, lines whose text hasn't changed keep their corrections. New and changed lines are parsed.

### Search and tags

- One search box matches recipe titles, ingredient names and tags. It is case-insensitive, including accented letters, and matches partial words.
- When several words are typed, every word must match, but each can match in a different place. `chicken lemon` finds "Roast chicken" with lemon in its ingredients.
- Recipes can have any number of free-form tags, stored in lower case.  They may be entered by the user in any case, but will be stored in lower case
- Tags are entered with a picker that suggests existing tags and accepts new ones. Tags that no recipe uses are not suggested or shown.
- Recipes can be filtered by tag. Choosing one or two tags shows recipes that have all of them. Choosing three or more shows recipes that have at least two of them.
- Recipes with the most matching tags come first. Recipes with the same number are listed newest first.
- If there is also text in the search box, recipes must match both the text and the tags. The text doesn't affect the order.
- Each recipe in the list shows its tags.
- The search and chosen tags are kept when opening a recipe and going back, and cleared after adding a recipe.

### Photos

- Each recipe can have one photo, which can be replaced or removed.
- JPEG, PNG and WebP are accepted, up to 10 MB.
- The server checks the file's actual content, not only its extension.
- Photos are added, replaced and removed on the recipe's page. Removing asks for confirmation.
- The browser shrinks each photo to 1600 pixels on its longest side and saves it as JPEG before uploading. This also removes hidden data such as GPS location. The server doesn't resize.
- Each recipe in the list shows a small thumbnail of its photo. Recipes without one show a plain placeholder, so that titles line up.

### API status

- A small icon in the top left corner shows whether the page can reach the API: a slowly pulsing green dot when online, a red cross when offline.
- The page checks when it loads, every 30 seconds, and when the user returns to the tab.
- The icon has a text label for screen readers and doesn't pulse if the device is set to reduce motion.

## Data model

**Recipe**

| Field | Notes |
|---|---|
| id | |
| title | Required |
| servings | Optional whole number |
| prep_minutes, cook_minutes | Optional whole numbers |
| photo_filename | Optional; the file is stored on disk, not in the database |
| created_at, updated_at | |

**Ingredient** (ordered, belongs to a recipe)

| Field | Notes |
|---|---|
| id, recipe_id, position | |
| original_text | The line as typed; never altered by corrections |
| quantity | Decimal; empty if not parsed |
| unit | Empty for counts and unparsed lines |
| name | Required |

**Step** (ordered, belongs to a recipe): id, recipe_id, position, text

**Tag**: id, name (unique), linked to recipes many-to-many

A recipe needs a title, at least one ingredient and at least one step.

## Architecture

- **Language:** TypeScript throughout, in strict mode.
- **Front end:** React, built with Vite. Designed for desktop first, but still usable on a phone.  
- **Design:** Material UI with React to be used
- **API:** Express, serving JSON under `/api`. It validates all input.
- **Security headers:** Helmet, configured to work over plain HTTP on the home network. `upgrade-insecure-requests` and HSTS are turned off, because browsers would otherwise request the app's files over HTTPS and fail on every device except the host. Check this against the installed version's defaults. If Helmet causes trouble, it can be removed later.
- **Validation:** Zod schemas, shared by the front end and API. Every endpoint that accepts input validates its body, URL and query parameters through a small validation middleware of our own, and returns a 400 if they are invalid.
- **Database:** SQLite, with versioned migrations.
- **Parser:** a pure function with no dependency on the UI or database, so it is easy to test.
- **Deployment:** one Docker container serves both the API and the built front end. The database and photos live on a mounted volume, so they survive rebuilds.
- **Deployment:** simple docker compose command to build and standup the container
- **Build:** use prettier as a formatter to keep the code consistentlty styled
- **Build:** use better-npm-audit to check for CVEs. High and critical issues fail the check. Exceptions need a written reason and an expiry date.

## Supply chain security

- **Minimum age:** npm only resolves package versions that are at least 3 days old, including indirect dependencies. This is set in a committed `.npmrc` with `min-release-age=3`.
- **Pinned versions:** `package.json` uses exact versions, with no `^` or `~`. `save-exact=true` in `.npmrc` makes this the default.
- **Lockfile:** `package-lock.json` is committed, because it pins the indirect dependencies that `package.json` doesn't list. Docker builds and clean installs use `npm ci`, which installs exactly what the lockfile says.
- **npm version:** older npm versions don't support `min-release-age`, so the project requires npm 11.21.3 or later, enforced with `engines` and `engine-strict=true`.
- **Urgent CVE fixes:** if a fix is less than 3 days old, exempt only the affected package, for one command:
  `npm install <package>@<version> --min-release-age-exclude=<package>`
  - If the fix also needs new versions of related packages, exempt those by name too.
  - Never change `.npmrc` for this. The exemption ends with the command, so the 3-day default stays in place.
  - Each exemption needs human approval, and the commit message records the CVE and the reason.

## Testing

- **Vitest:** the parser, covered thoroughly, and the API against a temporary database. Every endpoint that accepts input has a test that sends invalid input and expects a 400.
- **Playwright:** the main journeys, which are adding a recipe, finding it by search, editing it and deleting it.
- Type checking, linting and all tests must pass before a slice is considered done.
- After each slice, run Prettier and better-npm-audit to make sure the code is consistently formatted and has no unreviewed high or critical CVEs.

## Out of scope for version 1

- Accounts, logins, and tracking who changed what
- Scaling servings
- Shopping lists
- Importing from a URL
- Unit conversion and US units
- Source links and notes
- Meal planning, nutrition, ratings and offline use

## Build order

Each slice ends with working, tested software and a stop for review.

1. **Skeleton**, in two parts with a review after each:
   - **1a. Tooling and API:** project structure with a shared schema folder, TypeScript, linting, Prettier, better-npm-audit, the supply chain settings, Vitest, and Express with Helmet, the Zod validation middleware and a health-check endpoint.
   - **1b. Front end:** React, Vite and Material UI, with a page that calls the health check, and Playwright.
2. **Add and list recipes:** title, servings, times and steps, with ingredients as plain lines saved unparsed.
3. **View, edit and delete.**
4. **Ingredient parser:** the parser, then the review-and-correct screen. Recipes saved in earlier slices are parsed the next time they are edited.
5. **Tags and search.**
6. **Photos.** Serve the built front end from Express first, so the page is tested under Helmet's content policy.
7. **Docker packaging:** container, Docker Compose file, volume, and backup instructions. Check that the app works from a second device, not only on `localhost`.

## Open questions

1. Decide by slice 7: which machine will host the container? If it is Windows with WSL2, other devices may need extra network setup to reach it.
2. Decide by slice 7: how should the database and photos be backed up?
