# homelab-recipes

The household cookbook: browse recipes from many cuisines and drinks of every kind, cook from a
phone with a step-by-step mode, rate them, keep favorites and lists, note what was changed, and log
each time a dish was made. Suggestions follow each person's tastes, a recipe, a drink and an
ingredient are picked each day, and every dish comes with a drink to go with it. Recipes come from a
private content repository and can also be written in the app.

## Features

- Tabs: Recipes (food), Pastry (pastries, and cakes among the desserts), Bread, Drinks (cocktails,
  mocktails, wine, beer, tea, coffee, hot chocolate, smoothies...), Wine, Fridge, Ingredients, For you
  (suggestions) and Pairings (a guide).
- Wine: about 60 bottles to try, among wines the SAQ (Québec) usually carries, in ten styles
  (sparkling to fortified), each with grapes, region, a rough price band, a note, what to eat with
  it, a link to the recipes that go with it and a search at the SAQ (stock changes, so no product
  codes). Each person gives stars and a tasting note with the day (both read both), marks wines
  they want to try, and adds bottles that are not in the list (only who added one removes it).
  "To try next" picks for either person or both: without stars a first tour, one wine per style;
  then wines close in style, grape, region and country to the ones liked, away from the ones
  disliked, plus a style not tasted yet (`src/wines.js`). None if the survey says no alcohol.
- Fridge: one shared list of what is in the fridge (with an optional use-by date) and what is
  always in the cupboard (seeded once with salt, pepper, oil, sugar, flour, vinegar, baking powder
  and "spices", which covers the usual dried spices). It shows the recipes ready to cook, then
  those missing one or two ingredients, the ones using what goes off soonest first. Ingredient
  lines are reduced to their words, without amounts, units, plurals or descriptions, with
  synonyms (courgette and zucchini, coriander and cilantro...); water, ice, salt, pepper and
  optional or garnish lines never count (`src/fridge.js`). Food only, unless drinks are asked for.
- Ingredients: notes and tips on what to try cooking with, grouped by kind: spices, herbs,
  flowers, chillies, flours, grains, ferments and sauces, sugars, dairy, nuts and seeds,
  vegetables, fruit, mushrooms, beef, pork, lamb, chicken and duck, the sea, tea and coffee, and
  baking (`src/ingredients.js`, `src/ingredients-more.js`), each with the recipes that use it.
  Cuts of meat show a drawing of the animal with the part lit up, and each animal's group opens
  with the whole drawing: a part leads to its cut (`public/cuts.js`). An ingredient's terms match
  from the start of a word, its words whole, so "apple" does not find pineapple.
- Today, on the Recipes tab: a recipe, a drink and an ingredient of the day (with a note, a tip
  and the recipes that use it). Chosen at the first visit of the day in the server's time zone
  (`TZ`), the same for both, never one picked in the last 60 days nor one with an ingredient either
  person avoids, and no alcoholic drink if either answered no to alcohol. The ingredient of the
  day is never an everyday vegetable, fruit or nut.
- Browse: search (title, ingredients, cuisines, techniques), filters by course, cuisine, level and
  time, favorites or one of one's lists, sorted by name, rating, newest, quickest or not made yet.
- A recipe: ingredients in groups, a serving scaler (grams and millilitres stay whole, other
  amounts in halves, thirds and quarters), ingredients to tick off, numbered steps, notes, the
  source and a drink pairing.
- Cook mode: one step at a time in large type, the ingredients a tap away, arrow keys, and the
  screen kept awake (Wake Lock) while it is open.
- Drinks: a kind, with or without alcohol (by default from the kind), the glass and the garnish;
  filters by kind, main spirit and alcohol. The main spirit (gin, rum, whisky, wine, liqueur...) is
  worked out from the ingredients: the base spirit with the largest amount (`mainSpirit` in
  `src/recipe.js`).
- Tags on a recipe: its course (or kind of drink), cuisines and main spirit open the list filtered
  by them; techniques and diets follow.
- Pairings: a recipe without a drink of its own shows a wine and an alcohol-free choice with the
  reason (`src/pairing.js`), and the Pairings tab explains the principles, dish by dish, with tea
  and coffee brewing times.
- My tastes (a survey per person): cuisines loved, to discover or not wanted, courses wanted,
  techniques to learn, how much challenge, weeknight time, spice, preferred diets, ingredients to
  avoid, drinks, and dishes dreamt of. Both read both (the answers also steer which recipes are
  added); each answers their own.
- For you: suggestions for either person or both, scored from the survey, the ratings each gave
  (a taste profile by cuisine, technique and course), the other person's ratings and what was made
  lately (`src/suggest.js`), in sections: Something new, Quick tonight, Make it again, For you and
  Something to drink. Each suggestion shows its reasons. Ingredients to avoid always rule a recipe
  out.
- Per person: a 1 to 5 star rating (the other person's is shown next to it), favorites and named
  lists. Favorites and lists are private; ratings, comments and the "made it" log are shared.
- Photos taken while cooking, on any recipe or on a "made it" entry, with a caption. The page
  shrinks each photo to at most 2000 px and re-encodes it as JPEG before sending it, which also
  drops the camera's metadata (place, phone). The first photo of a recipe without a picture becomes
  its picture; either person can pick another. Each person captions or deletes only their own.
- Comments for tweaks and ideas (each person edits or deletes their own), and a "made it" log with
  the day and an optional note.
- Recipes written or edited in the app. Editing a recipe from the content repository keeps the
  app's copy from then on; "Undo our changes" brings back the repository's version.
- Signed in by the household client certificate (no passwords). `PEOPLE` names the certificates
  of user1 and user2, in that order; their names are chosen in the app (asked at the first visit). Another certificate may
  read but not change anything. Only the admin role sees the details of a failed sync and can
  start one.
- SQLite with write-ahead logging.

## Content repository

The app fetches a git repository (`CONTENT_REPO`, branch `CONTENT_BRANCH`, default `main`) at start
and every `SYNC_INTERVAL_SECONDS` (default 900), over SSH with a deploy key (`CONTENT_SSH_KEY`)
and GitHub's pinned host key. Each recipe is a folder:

```text
recipes/
  shakshuka/
    recipe.json
    photo.jpg      optional: jpg, jpeg, png or webp, at most 3 MiB
```

The folder name is the recipe's id: lowercase letters, digits and dashes. `recipe.json`:

```json
{
  "title": "Shakshuka",
  "summary": "Eggs poached in a spiced tomato and pepper sauce.",
  "course": "main",
  "cuisines": ["north african", "middle eastern"],
  "difficulty": "easy",
  "techniques": ["simmering"],
  "diets": ["vegetarian"],
  "servings": 2,
  "servingsLabel": "",
  "time": { "prep": 10, "cook": 25, "total": null },
  "ingredients": ["2 tbsp olive oil", "1 onion, sliced", "400 g canned tomatoes", "4 eggs"],
  "steps": ["Soften the onion.", "Add the tomatoes and simmer.", "Poach the eggs in the sauce."],
  "notes": "",
  "source": { "name": "", "url": "" },
  "pairing": "A light, chilled red"
}
```

A drink (`"course": "drink"`) adds
`"drink": { "type": "cocktail", "alcoholic": true, "glass": "Coupe", "garnish": "Lemon twist" }`:
`type` is one of cocktail, mocktail, spirit, wine, beer, cider, tea, coffee, chocolate, smoothie,
juice, other; `alcoholic` defaults to true for cocktail, spirit, wine, beer and cider.

- `title`, `course`, `ingredients` and `steps` are required. `course` is one of breakfast, starter,
  soup, salad, main, side, basics, bread, pastry, dessert, drink; `difficulty` one of easy,
  intermediate (the default), advanced, project.
- Ingredients are lines read as amount, unit, item and note (`"1 1/2 cups milk"`,
  `"2-3 cloves garlic, crushed"`); a line without an amount is kept as written and not scaled.
  Groups: `[{ "group": "Dough", "items": [...] }, ...]`. Steps may be grouped the same way.
- Times are in minutes. Up to 4 cuisines, 8 techniques and 8 diets, lowercase with dashes. The
  survey's choices (`src/suggest.js`) are the words suggestions match, such as `north-african`,
  `sichuan`, `lamination`, `choux`, `fresh-pasta`, `vegetarian`: use them when they fit.

Rules of an import: a new folder adds a recipe; a changed one updates it unless it was edited in
the app; a removed one hides it (its ratings, comments and log stay, and come back with it). A
folder that cannot be read is skipped and reported to the admin, and a repository without a
`recipes/` folder changes nothing. [`examples/recipes`](examples/recipes) has six sample recipes, two of them drinks.

## Run locally

Requires Node.js 24 or newer, and git for the content repository. No package install is needed.

```sh
git init recipes-content && cp -r examples/recipes recipes-content/ \
  && git -C recipes-content add -A && git -C recipes-content commit -m recipes
DEV_IDENTITY=admin:alice PEOPLE=alice,bob CONTENT_REPO=$PWD/recipes-content WORK_DIR=./work npm start
```

Open [http://localhost:8080](http://localhost:8080). The default database is
`./data/recipes.sqlite`; set `PORT`, `HOST` or `DB_PATH` to change the port, address or database
file. With `METRICS_PORT` set, `/metrics` is served only on that port. Without `CONTENT_REPO`, the
app works with the recipes written in it.

In the homelab, Traefik checks the household client certificate and passes its name (CN) and
role (OU) to the app; `src/identity.js` (the same file in every homelab app) reads them only when
`IDENTITY_REQUIRED=true`.

Run the tests with `npm test`.

## API

- `GET /api/me`: the signed-in person, both names, the courses and levels.
- `PUT /api/people/:id` (`{ "name": ... }`): one's own name.
- `GET /api/recipes`: every recipe in short, with ratings, one's favorites and lists, how often it
  was made, one's lists and the sync state.
- `POST /api/recipes`, `GET`/`PUT /api/recipes/:id`, `DELETE /api/recipes/:id` (app recipes only),
  `POST /api/recipes/:id/reset` (undo the app's changes to a repository recipe).
- `PUT /api/recipes/:id/rating` (`{ "stars": 1-5 | null }`), `PUT /api/recipes/:id/favorite`
  (`{ "favorite": true | false }`).
- `POST /api/recipes/:id/comments`, `PUT`/`DELETE /api/comments/:id`.
- `POST /api/recipes/:id/cooked` (`{ day, note? }`), `DELETE /api/cooked/:id`.
- `POST /api/lists`, `PUT`/`DELETE /api/lists/:id`, `PUT`/`DELETE /api/lists/:id/recipes/:recipeId`.
  Another person's list answers 404, like one that does not exist.
- `GET /api/today`: the day's recipe, drink and ingredient.
- `GET /api/fridge?drinks=1`: the fridge and cupboard lists, the ingredient names to suggest, and
  the matching recipes (`{ id, missing, uses, soon }`). `POST /api/fridge` (`{ kind: "fridge" |
  "cupboard", name, useBy? }`), `DELETE /api/fridge/:id`, `DELETE /api/fridge` (empties the
  fridge): either person; a certificate not linked to a person only reads.
- `GET /api/wines?for=user1|user2|both`: the styles, every wine with both people's stars, notes and
  wishes, and the picks with their reasons. `PUT /api/wines/:id/rating` (`{ stars: 1-5 | null,
  note?, day? }`, one's own), `PUT /api/wines/:id/wish` (`{ wish }`), `POST /api/wines` (`{ producer,
  name, style, country?, region?, grapes?, price?: 1-3 }`), `DELETE /api/wines/:id` (an added bottle,
  by who added it).
- `GET /api/ingredients`: the kinds and every ingredient with its note, tip, cut of meat if any and
  the recipes that use it.
- `GET`/`PUT /api/survey`: both surveys and the choices; `PUT` saves one's own.
- `GET /api/suggestions?for=user1|user2|both`: sections of recipe ids with their reasons.
- `POST /api/recipes/:id/photos?caption=&cooked=` (body: a JPEG, `Content-Type: image/jpeg`, 4 MiB
  at most), `PUT`/`DELETE /api/photos/:id` (one's own), `PUT /api/recipes/:id/cover`
  (`{ "photo": id | null }`), `GET /uploads/:id.jpg`.
- `POST /api/sync` (admin): fetch the content repository now.
- `GET /photos/:id`: a recipe's photo, cached for good (the URL carries its hash).

Refused requests are counted in `homelab_authz_denied_total` (alert AppAuthorizationDenied).

## Operations

- `GET /healthz` checks the database. `/metrics`: `homelab_recipes_db_up`, database and WAL size,
  recipes by origin, ratings, comments, dishes made, photos and their size, the content sync
  (`homelab_recipes_content_last_success_timestamp_seconds`, `..._syncs_total{result}`,
  `..._invalid`, `..._configured`) and `homelab_authz_denied_total`.
- The container runs as UID/GID `1000:1000`, listens on port `8080`, keeps the database and the
  uploaded photos (`/data/photos`, or `PHOTOS_DIR`) in `/data` (mount persistent storage there) and the fetched repository in `/work` (scratch space). It needs
  outbound SSH to GitHub. Only Traefik may reach the app port: the identity header is trusted
  because of that network policy (`homelab-app` chart, `identity.enabled`).
- Logs are JSON: sync results and the ids of folders that could not be read, never comments or
  notes.

## Tracing

The image starts with `node --import ./tracing.mjs server.js`. `tracing.mjs` (the same file in
every homelab app) loads OpenTelemetry only when `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` is set, as
the `homelab-app` chart does, and sends the spans to VictoriaTraces. Without it, it does nothing.
The OpenTelemetry packages are the only runtime dependencies; CI scans them and the image with
Trivy.
