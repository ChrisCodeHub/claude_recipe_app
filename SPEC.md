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
- Recognised units: g, kg, ml, l, tsp, tbsp. Common spellings such as `grams` and `tablespoons` also work.  Typos will be corrected before they are stored
- A line with a number but no unit is a count, such as `2 eggs`.
- Quantities can be whole numbers, decimals or fractions, such as `1.5`, `1/2`, `½` and `1 1/2` **(assumed)**.
- A line that can't be parsed, such as `salt to taste`, is kept with the whole text as its name. It never blocks saving.
- Unsupported units, such as `2 cups flour`, are not converted. The line is treated as unparsed, so `cups flour` is never saved as an ingredient name
- The original line is always kept.

### Search and tags

- One search box matches recipe titles, ingredient names and tags. It is case-insensitive and matches partial words.
- Recipes can have any number of free-form tags, stored in lower case.  They may be entered by the user in any case, but will be stored in lower case
- Recipes can be filtered by tag. Choosing several tags shows recipes that have all of them

### Photos

- Each recipe can have one photo, which can be replaced or removed.
- JPEG, PNG and WebP are accepted, up to 10 MB.
- The server checks the file's actual content, not only its extension.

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
| original_text | The line as typed |
| quantity | Empty if not parsed |
| unit | Empty for counts and unparsed lines |
| name | Required |

**Step** (ordered, belongs to a recipe): id, recipe_id, position, text

**Tag**: id, name (unique), linked to recipes many-to-many

A recipe needs a title, at least one ingredient and at least one step.

## Architecture

- **Language:** TypeScript throughout, in strict mode.
- **Front end:** React, built with Vite. Designed for desktop first, but still usable on a phone.  
- **Design:** Material UI with React to be used
- **API:** express, serving JSON under `/api`. It validates all input.
- **SAFETY:** lets have Helmt and ZOD as express middleware to protect the application
- **Database:** SQLite, with versioned migrations.
- **Parser:** a pure function with no dependency on the UI or database, so it is easy to test.
- **Deployment:** one Docker container serves both the API and the built front end. The database and photos live on a mounted volume, so they survive rebuilds.
- **Deployment:** simple docker compose command to build and standup the container
- **Build:** use prettier as a formatter to keep the code consistentlty styled
- **Build:** use better-audit to check for CVEs


## Testing

- **Vitest:** the parser, covered thoroughly, and the API against a temporary database.
- **Playwright:** the main journeys, which are adding a recipe, finding it by search, editing it and deleting it.
- Type checking, linting and all tests must pass before a slice is considered done.
- after each step, run prettier and better-audit to make sure the code is consistently formatted and CVE safe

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

1. **Skeleton:** project structure, tooling, a health-check endpoint, and a page that calls it.
2. **Add and list recipes:** title, servings, times and steps, with ingredients as plain lines saved unparsed.
3. **View, edit and delete.**
4. **Ingredient parser:** the parser, then the review-and-correct screen.
5. **Tags and search.**
6. **Photos.**
7. **Docker packaging:** container, volume, and backup instructions.

## Open questions

1. Which machine will host the container? If it is Windows with WSL2, other devices may need extra network setup to reach it.
2. Should photos be resized on upload? This saves space but adds a dependency.
3. How should the database and photos be backed up?
