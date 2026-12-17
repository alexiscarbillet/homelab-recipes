import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApp } from "../src/app.js";
import { resetAuthzMetrics } from "../src/identity.js";
import { pairingHint } from "../src/pairing.js";
import { mainSpirit, normalizeRecipe, parseIngredientLine, RecipeError, slugify } from "../src/recipe.js";
import { fridgeMatches, ingredientWords } from "../src/fridge.js";
import { normalizeSurvey } from "../src/suggest.js";

// What Traefik's passTLSClientCert middleware sends for a personal certificate.
const cert = (role, user) => encodeURIComponent(`Subject="OU=${role},CN=${user}"`);
const as = (user, role = "member") => ({ "X-Forwarded-Tls-Client-Cert-Info": cert(role, user) });
const alice = as("alice", "admin");
const bob = as("bob");
const carol = as("carol");

const PANCAKES = {
  title: "Pancakes",
  summary: "Fluffy breakfast pancakes.",
  course: "breakfast",
  cuisines: ["American"],
  difficulty: "easy",
  servings: 4,
  time: { prep: 10, cook: 20 },
  ingredients: ["200 g flour", "1 1/2 cups milk", "2 eggs, beaten", "a pinch of salt"],
  steps: ["Mix the dry things.", "Whisk in the milk and eggs.", "Cook on a hot pan."]
};
const BREAD = {
  title: "Country loaf",
  course: "bread",
  cuisines: ["French"],
  difficulty: "project",
  ingredients: [{ group: "Levain", items: ["50 g starter", "50 g water"] }, { group: "Dough", items: ["500 g flour", "350 g water", "10 g salt"] }],
  steps: ["Build the levain.", "Mix, fold, shape.", "Bake at 250 °C."]
};

function closeServer(server) {
  if (!server.listening) return Promise.resolve();
  return new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "pipe" }).toString().trim();

// A content repository in a temporary folder: recipes/<id>/recipe.json.
function contentRepo(dir) {
  mkdirSync(dir, { recursive: true });
  execFileSync("git", ["init", "--quiet", "--initial-branch", "main", dir]);
  git(dir, "config", "user.email", "test@example.com");
  git(dir, "config", "user.name", "test");
  git(dir, "config", "core.autocrlf", "false");
  return {
    write(id, recipe) {
      mkdirSync(join(dir, "recipes", id), { recursive: true });
      writeFileSync(join(dir, "recipes", id, "recipe.json"), typeof recipe === "string" ? recipe : JSON.stringify(recipe));
    },
    photo(id, bytes) {
      writeFileSync(join(dir, "recipes", id, "photo.png"), bytes);
    },
    remove(id) {
      rmSync(join(dir, "recipes", id), { recursive: true, force: true });
    },
    commit(message = "update") {
      git(dir, "add", "-A");
      git(dir, "commit", "--quiet", "--allow-empty", "-m", message);
    }
  };
}

async function startApp(t, { env = { IDENTITY_REQUIRED: "true", PEOPLE: "alice,bob" }, withRepo = true } = {}) {
  const directory = await mkdtemp(join(tmpdir(), "homelab-recipes-test-"));
  const repoDir = join(directory, "repo");
  const repo = withRepo ? contentRepo(repoDir) : null;
  const server = createApp({
    dbPath: join(directory, "recipes.sqlite"),
    env,
    clock: () => new Date("2027-03-01T12:00:00Z"),
    contentOptions: { repo: withRepo ? repoDir : "", workDir: join(directory, "work"), timeoutMs: 30_000 }
  });
  // One hook: Windows cannot delete an open database, so close the server first.
  t.after(async () => {
    await closeServer(server);
    await rm(directory, { recursive: true, force: true });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { server, repo, baseUrl: `http://127.0.0.1:${server.address().port}` };
}

async function call(baseUrl, path, identity = {}, { method = "GET", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...identity },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : await response.text();
  return { status: response.status, body: data, headers: response.headers };
}

const recipes = async (baseUrl, who = alice) => (await call(baseUrl, "/api/recipes", who)).body.recipes;
const sync = (baseUrl) => call(baseUrl, "/api/sync", alice, { method: "POST" });

// ------------------------------------------------------------------ parsing

test("ingredients: quantities, fractions, ranges, units and notes", () => {
  assert.deepEqual(parseIngredientLine("200 g flour"), { qty: 200, qtyMax: null, unit: "g", item: "flour", note: "" });
  assert.equal(parseIngredientLine("1/2 cup sugar").qty, 0.5);
  assert.equal(parseIngredientLine("1 1/2 cups milk").qty, 1.5);
  assert.equal(parseIngredientLine("½ tsp salt").qty, 0.5);
  const range = parseIngredientLine("2-3 cloves garlic, crushed");
  assert.equal(range.qty, 2);
  assert.equal(range.qtyMax, 3);
  assert.equal(range.note, "crushed");
  const free = parseIngredientLine("a pinch of salt");
  assert.equal(free.qty, null);
  assert.equal(free.item, "a pinch of salt");
});

test("recipes: normalized, validated, grouped", () => {
  const recipe = normalizeRecipe(PANCAKES);
  assert.equal(recipe.course, "breakfast");
  assert.deepEqual(recipe.cuisines, ["american"]);
  assert.equal(recipe.prepMinutes, 10);
  assert.equal(recipe.totalMinutes, null);
  assert.equal(recipe.ingredients.length, 1);
  assert.equal(recipe.ingredients[0].items.length, 4);
  const bread = normalizeRecipe(BREAD);
  assert.deepEqual(bread.ingredients.map((group) => group.group), ["Levain", "Dough"]);
  assert.equal(normalizeRecipe({ ...PANCAKES, difficulty: undefined }).difficulty, "intermediate");
  assert.throws(() => normalizeRecipe({ ...PANCAKES, title: "" }), RecipeError);
  assert.throws(() => normalizeRecipe({ ...PANCAKES, course: "brunch" }), RecipeError);
  assert.throws(() => normalizeRecipe({ ...PANCAKES, source: { url: "javascript:alert(1)" } }), RecipeError);
  assert.equal(slugify("Crème brûlée à l'orange"), "creme-brulee-a-l-orange");
});

// ------------------------------------------------------------------ content repository

test("content: imports, updates, keeps edits, retires removed folders", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.write("country-loaf", BREAD);
  repo.write("Bad_Name", PANCAKES);
  repo.write("broken", "{ not json");
  repo.commit("first");

  const first = await sync(baseUrl);
  assert.equal(first.status, 200);
  assert.equal(first.body.sync.failing, false);
  assert.deepEqual(first.body.sync.invalid.map((entry) => entry.id).sort(), ["Bad_Name", "broken"]);
  assert.deepEqual((await recipes(baseUrl)).map((recipe) => recipe.id), ["country-loaf", "pancakes"]);

  // A member sees that the sync works, not the private repository's file names.
  const view = (await call(baseUrl, "/api/recipes", bob)).body.sync;
  assert.equal(view.failing, false);
  assert.equal(view.invalid, undefined);

  // Edited in the app: the repository's later change does not overwrite it.
  const edited = await call(baseUrl, "/api/recipes/pancakes", bob, { method: "PUT", body: { ...PANCAKES, title: "Our pancakes" } });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.recipe.editedBy, "user2");
  repo.write("pancakes", { ...PANCAKES, title: "Pancakes v2" });
  repo.write("country-loaf", { ...BREAD, title: "Country loaf v2" });
  repo.commit("second");
  await sync(baseUrl);
  const byId = Object.fromEntries((await recipes(baseUrl)).map((recipe) => [recipe.id, recipe]));
  assert.equal(byId.pancakes.title, "Our pancakes");
  assert.equal(byId["country-loaf"].title, "Country loaf v2");

  // Undo our changes: back to the repository's version.
  const reset = await call(baseUrl, "/api/recipes/pancakes/reset", alice, { method: "POST" });
  assert.equal(reset.status, 200);
  assert.equal(reset.body.recipe.title, "Pancakes v2");
  assert.equal(reset.body.recipe.editedAt, null);
  assert.equal((await call(baseUrl, "/api/recipes/pancakes/reset", alice, { method: "POST" })).status, 409);

  // Removed from the repository: hidden, but its ratings and notes stay in the database.
  await call(baseUrl, "/api/recipes/country-loaf/rating", alice, { method: "PUT", body: { stars: 5 } });
  repo.remove("country-loaf");
  repo.commit("third");
  await sync(baseUrl);
  assert.deepEqual((await recipes(baseUrl)).map((recipe) => recipe.id), ["pancakes"]);
  repo.write("country-loaf", BREAD);
  repo.commit("fourth");
  await sync(baseUrl);
  const back = (await recipes(baseUrl)).find((recipe) => recipe.id === "country-loaf");
  assert.equal(back.ratings.user1, 5);
});

test("content: a repository without recipes/ retires nothing", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  await sync(baseUrl);
  repo.remove("pancakes");
  repo.commit("empty");
  const second = await sync(baseUrl);
  assert.equal(second.body.sync.failing, true);
  assert.match(second.body.sync.error, /no recipes\/ folder/);
  assert.equal((await recipes(baseUrl)).length, 1);
});

test("content: photos are served with a long cache and an ETag", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.photo("pancakes", Buffer.from("89504e470d0a1a0a", "hex"));
  repo.commit("photo");
  await sync(baseUrl);
  const [recipe] = await recipes(baseUrl);
  assert.match(recipe.photo, /^\/photos\/pancakes\?v=/);
  const photo = await fetch(`${baseUrl}${recipe.photo}`);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("content-type"), "image/png");
  assert.match(photo.headers.get("cache-control"), /immutable/);
  const again = await fetch(`${baseUrl}/photos/pancakes`, { headers: { "If-None-Match": photo.headers.get("etag") } });
  assert.equal(again.status, 304);
  assert.equal((await fetch(`${baseUrl}/photos/missing`)).status, 404);
});

test("content: an app recipe's id is never taken over by the repository", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  const created = await call(baseUrl, "/api/recipes", alice, { method: "POST", body: PANCAKES });
  assert.equal(created.status, 201);
  assert.equal(created.body.recipe.id, "my-pancakes");
  assert.equal((await call(baseUrl, "/api/recipes", alice, { method: "POST", body: PANCAKES })).body.recipe.id, "my-pancakes-2");
  repo.write("my-pancakes", { ...PANCAKES, title: "Taken over" });
  repo.commit("clash");
  const result = await sync(baseUrl);
  assert.deepEqual(result.body.sync.invalid.map((entry) => entry.id), ["my-pancakes"]);
  assert.equal((await call(baseUrl, "/api/recipes/my-pancakes", alice)).body.recipe.title, "Pancakes");
});

// ------------------------------------------------------------------ permissions

test("permissions: certificates, unlinked readers, admin-only sync", async (t) => {
  resetAuthzMetrics();
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  assert.equal((await call(baseUrl, "/api/recipes")).status, 401);
  assert.equal((await call(baseUrl, "/api/sync", bob, { method: "POST" })).status, 403);
  await sync(baseUrl);

  // carol has a household certificate but is not one of the two people: read only.
  assert.equal((await recipes(baseUrl, carol)).length, 1);
  for (const [path, method, body] of [
    ["/api/recipes", "POST", PANCAKES],
    ["/api/recipes/pancakes", "PUT", PANCAKES],
    ["/api/recipes/pancakes/rating", "PUT", { stars: 4 }],
    ["/api/recipes/pancakes/favorite", "PUT", { favorite: true }],
    ["/api/recipes/pancakes/comments", "POST", { body: "hi" }],
    ["/api/recipes/pancakes/cooked", "POST", { day: "2027-03-01" }],
    ["/api/lists", "POST", { name: "Weekend" }]
  ]) {
    assert.equal((await call(baseUrl, path, carol, { method, body })).status, 403, `${method} ${path}`);
  }

  // Repository recipes cannot be deleted; app ones can.
  assert.equal((await call(baseUrl, "/api/recipes/pancakes", alice, { method: "DELETE" })).status, 409);
  const mine = (await call(baseUrl, "/api/recipes", bob, { method: "POST", body: BREAD })).body.recipe;
  assert.equal(mine.createdBy, "user2");
  assert.equal((await call(baseUrl, `/api/recipes/${mine.id}`, alice, { method: "DELETE" })).status, 200);

  const metrics = await (await fetch(`${baseUrl}/metrics`)).text();
  assert.match(metrics, /homelab_authz_denied_total\{[^}]*reason="forbidden"/);
  assert.match(metrics, /homelab_recipes_recipes\{origin="repo"\} 1/);
  assert.match(metrics, /homelab_recipes_content_syncs_total\{result="success"\} 1/);
});

test("ratings, favorites, comments and the cooked log are per person", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  await sync(baseUrl);
  const path = "/api/recipes/pancakes";

  assert.deepEqual((await call(baseUrl, `${path}/rating`, alice, { method: "PUT", body: { stars: 4 } })).body.ratings, { user1: 4, user2: null });
  assert.deepEqual((await call(baseUrl, `${path}/rating`, bob, { method: "PUT", body: { stars: 2 } })).body.ratings, { user1: 4, user2: 2 });
  assert.deepEqual((await call(baseUrl, `${path}/rating`, bob, { method: "PUT", body: { stars: null } })).body.ratings, { user1: 4, user2: null });
  assert.equal((await call(baseUrl, `${path}/rating`, bob, { method: "PUT", body: { stars: 6 } })).status, 400);

  await call(baseUrl, `${path}/favorite`, alice, { method: "PUT", body: { favorite: true } });
  assert.equal((await recipes(baseUrl, alice))[0].favorite, true);
  assert.equal((await recipes(baseUrl, bob))[0].favorite, false);

  const commented = await call(baseUrl, `${path}/comments`, alice, { method: "POST", body: { body: "Less sugar next time." } });
  assert.equal(commented.status, 201);
  const [comment] = commented.body.recipe.comments;
  assert.equal(comment.author, "user1");
  assert.equal((await call(baseUrl, `/api/comments/${comment.id}`, bob, { method: "PUT", body: { body: "changed" } })).status, 403);
  assert.equal((await call(baseUrl, `/api/comments/${comment.id}`, bob, { method: "DELETE" })).status, 403);
  const changed = await call(baseUrl, `/api/comments/${comment.id}`, alice, { method: "PUT", body: { body: "Half the sugar." } });
  assert.equal(changed.body.recipe.comments[0].body, "Half the sugar.");

  const cooked = await call(baseUrl, `${path}/cooked`, bob, { method: "POST", body: { day: "2027-02-28", note: "Added blueberries" } });
  assert.equal(cooked.status, 201);
  assert.equal((await call(baseUrl, `${path}/cooked`, bob, { method: "POST", body: { day: "28/02/2027" } })).status, 400);
  const [entry] = cooked.body.recipe.cooked;
  assert.equal((await call(baseUrl, `/api/cooked/${entry.id}`, alice, { method: "DELETE" })).status, 403);
  assert.deepEqual((await recipes(baseUrl))[0].cooked, { times: 1, last: "2027-02-28" });
  assert.equal((await call(baseUrl, `/api/cooked/${entry.id}`, bob, { method: "DELETE" })).status, 200);
});

test("lists are private: another person's list answers like a missing one", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  await sync(baseUrl);

  const created = await call(baseUrl, "/api/lists", alice, { method: "POST", body: { name: "Sunday" } });
  assert.equal(created.status, 201);
  const [list] = created.body.lists;
  assert.equal((await call(baseUrl, "/api/lists", alice, { method: "POST", body: { name: "Sunday" } })).status, 409);
  assert.equal((await call(baseUrl, "/api/lists", bob, { method: "POST", body: { name: "Sunday" } })).status, 201);

  const added = await call(baseUrl, `/api/lists/${list.id}/recipes/pancakes`, alice, { method: "PUT" });
  assert.equal(added.body.lists.find((entry) => entry.id === list.id).count, 1);
  assert.deepEqual((await recipes(baseUrl, alice))[0].lists, [list.id]);
  assert.deepEqual((await recipes(baseUrl, bob))[0].lists, []);
  assert.deepEqual((await call(baseUrl, "/api/recipes", bob)).body.lists.map((entry) => entry.name), ["Sunday"]);
  assert.notEqual((await call(baseUrl, "/api/recipes", bob)).body.lists[0].id, list.id);

  for (const [path, method, body] of [
    [`/api/lists/${list.id}`, "PUT", { name: "Mine now" }],
    [`/api/lists/${list.id}`, "DELETE"],
    [`/api/lists/${list.id}/recipes/pancakes`, "PUT"],
    [`/api/lists/${list.id}/recipes/pancakes`, "DELETE"]
  ]) {
    assert.equal((await call(baseUrl, path, bob, { method, body })).status, 404, `${method} ${path}`);
  }
  assert.equal((await call(baseUrl, `/api/lists/${list.id}`, alice, { method: "PUT", body: { name: "Weekend" } })).body.lists[0].name, "Weekend");
  assert.deepEqual((await call(baseUrl, `/api/lists/${list.id}`, alice, { method: "DELETE" })).body.lists, []);
});

test("people: names are editable, the page and its headers are served", async (t) => {
  const { baseUrl } = await startApp(t, { withRepo: false });
  const me = await call(baseUrl, "/api/me", bob);
  assert.equal(me.body.user.person, "user2");
  assert.ok(me.body.courses.includes("pastry"));
  const renamed = await call(baseUrl, "/api/people/user2", bob, { method: "PUT", body: { name: "Bob" } });
  assert.equal(renamed.status, 200);
  assert.equal((await call(baseUrl, "/api/people/user1", carol, { method: "PUT", body: { name: "x" } })).status, 403);
  // Without a repository the app still works with its own recipes.
  assert.equal((await call(baseUrl, "/api/recipes", bob)).body.sync.failing, true);
  assert.equal((await call(baseUrl, "/api/recipes", bob, { method: "POST", body: PANCAKES })).status, 201);
  const page = await call(baseUrl, "/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
  assert.equal((await call(baseUrl, "/healthz")).status, 200);
  assert.equal((await call(baseUrl, "/nope")).status, 404);
});

// ------------------------------------------------------------------ drinks, pairings, survey, suggestions, today

const NEGRONI = {
  title: "Negroni", course: "drink", cuisines: ["italian"], drink: { type: "cocktail", glass: "Rocks" },
  ingredients: ["30 ml gin", "30 ml Campari", "30 ml sweet vermouth"], steps: ["Stir with ice and strain."]
};
const CHAI = {
  title: "Masala chai", course: "drink", cuisines: ["indian"], drink: { type: "tea" },
  ingredients: ["300 ml water", "2 tsp black tea", "200 ml milk"], steps: ["Simmer, strain."]
};
const CURRY = {
  title: "Green curry", course: "main", cuisines: ["thai"], difficulty: "intermediate", techniques: ["simmering"],
  time: { prep: 15, cook: 20 }, ingredients: ["400 ml coconut milk", "2 tbsp green curry paste", "300 g chicken", "coriander"],
  steps: ["Fry the paste in the cream.", "Add the chicken and the rest of the milk."]
};
const ECLAIRS = {
  title: "Chocolate éclairs", course: "pastry", cuisines: ["french"], difficulty: "advanced", techniques: ["choux"],
  ingredients: ["150 g flour", "4 eggs", "100 g dark chocolate"], steps: ["Make the choux.", "Fill and glaze."]
};

test("drinks: kind, alcohol from the kind unless given, nothing for food", () => {
  const negroni = normalizeRecipe(NEGRONI);
  assert.equal(negroni.drinkType, "cocktail");
  assert.equal(negroni.alcoholic, true);
  assert.equal(negroni.glass, "Rocks");
  assert.equal(normalizeRecipe(CHAI).alcoholic, false);
  assert.equal(normalizeRecipe({ ...CHAI, drink: { type: "tea", alcoholic: true } }).alcoholic, true);
  assert.equal(normalizeRecipe({ ...NEGRONI, drink: undefined }).drinkType, "other");
  assert.throws(() => normalizeRecipe({ ...NEGRONI, drink: { type: "potion" } }), RecipeError);
  const food = normalizeRecipe(PANCAKES);
  assert.equal(food.drinkType, "");
  assert.equal(food.alcoholic, null);
});

test("pairings: a hint from the dish, none for drinks or a recipe with its own", () => {
  assert.match(pairingHint(normalizeRecipe(CURRY)).wine, /Riesling/);
  assert.match(pairingHint(normalizeRecipe(ECLAIRS)).wine, /port/);
  assert.match(pairingHint(normalizeRecipe({ ...CURRY, title: "Bœuf bourguignon", cuisines: ["french"], ingredients: ["1 kg beef", "750 ml red wine"] })).wine, /Syrah/);
  // "fish sauce" alone does not make a dish fish.
  assert.doesNotMatch(pairingHint(normalizeRecipe({ ...CURRY, cuisines: ["vietnamese"], title: "Pork bowl", ingredients: ["400 g pork", "2 tbsp fish sauce"] })).wine, /Picpoul/);
  assert.equal(pairingHint(normalizeRecipe(NEGRONI)), null);
});

test("survey: validated; suggestions follow it, with reasons", async (t) => {
  assert.throws(() => normalizeSurvey({ cuisines: { thai: "maybe" } }), RecipeError);
  assert.throws(() => normalizeSurvey({ weeknightMinutes: 25 }), RecipeError);
  assert.deepEqual(normalizeSurvey({ avoid: [" Coriander ", "coriander"] }).avoid, ["coriander"]);

  const { baseUrl, repo } = await startApp(t);
  for (const [id, recipe] of [["pancakes", PANCAKES], ["green-curry", CURRY], ["eclairs", ECLAIRS], ["negroni", NEGRONI], ["masala-chai", CHAI]]) repo.write(id, recipe);
  repo.commit("all");
  await sync(baseUrl);

  assert.equal((await call(baseUrl, "/api/survey", carol)).status, 403);
  const answers = {
    cuisines: { french: "love", thai: "curious" }, techniques: ["choux"], challenge: "challenge",
    avoid: [], drinks: { alcohol: "no", types: ["tea"] }, wishes: "Croissants"
  };
  const saved = await call(baseUrl, "/api/survey", bob, { method: "PUT", body: answers });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.surveys.user2.wishes, "Croissants");
  assert.equal(saved.body.surveys.user1, null);
  assert.ok(saved.body.options.cuisines.includes("thai"));
  // Both read both surveys.
  assert.equal((await call(baseUrl, "/api/survey", alice)).body.surveys.user2.challenge, "challenge");

  const ids = (sections, id) => sections.find((section) => section.id === id)?.items.map((item) => item.id) ?? [];
  let { sections } = (await call(baseUrl, "/api/suggestions?for=user2", bob)).body;
  assert.deepEqual(ids(sections, "new").sort(), ["eclairs", "green-curry"]);
  assert.deepEqual(ids(sections, "drinks"), ["masala-chai"]);
  const eclairs = sections.find((section) => section.id === "new").items.find((item) => item.id === "eclairs");
  assert.ok(eclairs.reasons.includes("You love French food"));

  // An ingredient to avoid rules a recipe out, for that person and for both.
  await call(baseUrl, "/api/survey", bob, { method: "PUT", body: { ...answers, avoid: ["coriander"] } });
  ({ sections } = (await call(baseUrl, "/api/suggestions?for=both", alice)).body);
  assert.ok(!sections.flatMap((section) => section.items.map((item) => item.id)).includes("green-curry"));
  assert.equal((await call(baseUrl, "/api/suggestions?for=nobody", alice)).status, 400);

  // Today: the same picks all day, none avoided, no alcohol when someone said no.
  const today = (await call(baseUrl, "/api/today", alice)).body;
  assert.equal(today.day, "2027-03-01");
  assert.ok(["pancakes", "eclairs"].includes(today.recipe));
  assert.equal(today.drink, "masala-chai");
  assert.ok(today.ingredient.name);
  assert.ok(today.ingredient.recipes.length > 0);
  assert.deepEqual((await call(baseUrl, "/api/today", bob)).body, today);

  const recipe = (await call(baseUrl, "/api/recipes/negroni", alice)).body.recipe;
  assert.equal(recipe.drinkType, "cocktail");
  assert.equal(recipe.alcoholic, true);
  assert.equal(recipe.pairingHint, null);
  assert.match((await call(baseUrl, "/api/recipes/green-curry", alice)).body.recipe.pairingHint.alt, /lassi/);
});

test("photos: upload, cover, captions and deletes by their owner, files removed", async (t) => {
  const { baseUrl, repo, server } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  await sync(baseUrl);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 7), Buffer.from([0xff, 0xd9])]);
  const upload = (who, query = "", body = jpeg, type = "image/jpeg") => fetch(`${baseUrl}/api/recipes/pancakes/photos${query}`, {
    method: "POST", headers: { ...who, "Content-Type": type }, body
  });

  assert.equal((await upload(carol)).status, 403);
  assert.equal((await upload(bob, "", Buffer.from("not a photo at all, just some text that is long enough to pass the size check......................................"))).status, 400);
  assert.equal((await upload(bob, "", jpeg, "image/png")).status, 415);

  const cooked = (await call(baseUrl, "/api/recipes/pancakes/cooked", bob, { method: "POST", body: { day: "2027-02-28" } })).body.recipe.cooked[0];
  assert.equal((await upload(alice, `?cooked=${cooked.id}`)).status, 400);
  const first = await upload(bob, `?caption=${encodeURIComponent("Golden")}&cooked=${cooked.id}`);
  assert.equal(first.status, 201);
  let recipe = (await first.json()).recipe;
  const [photo] = recipe.photos;
  assert.equal(photo.caption, "Golden");
  assert.equal(photo.cookedId, cooked.id);
  // The first photo of a recipe without a picture becomes its cover, on the list too.
  assert.equal(recipe.cover, photo.id);
  assert.equal((await recipes(baseUrl))[0].photo, `/uploads/${photo.id}.jpg`);

  const file = await fetch(`${baseUrl}${photo.url}`);
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "image/jpeg");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), jpeg);
  assert.equal((await fetch(`${baseUrl}/uploads/00000000-0000-0000-0000-000000000000.jpg`)).status, 404);

  recipe = (await (await upload(alice)).json()).recipe;
  const second = recipe.photos.find((entry) => entry.person === "user1");
  assert.equal(recipe.cover, photo.id);
  assert.equal((await call(baseUrl, "/api/recipes/pancakes/cover", bob, { method: "PUT", body: { photo: second.id } })).body.recipe.cover, second.id);
  assert.equal((await call(baseUrl, "/api/recipes/pancakes/cover", bob, { method: "PUT", body: { photo: "nope" } })).status, 400);

  assert.equal((await call(baseUrl, `/api/photos/${second.id}`, bob, { method: "DELETE" })).status, 403);
  assert.equal((await call(baseUrl, `/api/photos/${second.id}`, bob, { method: "PUT", body: { caption: "x" } })).status, 403);
  assert.equal((await call(baseUrl, `/api/photos/${photo.id}`, bob, { method: "PUT", body: { caption: "Crisp edges" } })).body.recipe.photos.find((entry) => entry.id === photo.id).caption, "Crisp edges");
  const deleted = await call(baseUrl, `/api/photos/${second.id}`, alice, { method: "DELETE" });
  assert.equal(deleted.body.recipe.cover, null);
  assert.equal((await fetch(`${baseUrl}/uploads/${second.id}.jpg`)).status, 404);

  // Deleting an app recipe removes its photo files.
  const mine = (await call(baseUrl, "/api/recipes", bob, { method: "POST", body: BREAD })).body.recipe;
  const added = (await (await fetch(`${baseUrl}/api/recipes/${mine.id}/photos`, { method: "POST", headers: { ...bob, "Content-Type": "image/jpeg" }, body: jpeg })).json()).recipe.photos[0];
  const { existsSync } = await import("node:fs");
  const path = join(server.dbPath, "..", "photos", `${added.id}.jpg`);
  assert.ok(existsSync(path));
  await call(baseUrl, `/api/recipes/${mine.id}`, bob, { method: "DELETE" });
  assert.ok(!existsSync(path));
  assert.match(await (await fetch(`${baseUrl}/metrics`)).text(), /homelab_recipes_photos 1/);
});

test("the main spirit of a drink comes from its ingredients", () => {
  const spirit = (lines) => mainSpirit(normalizeRecipe({
    title: "A drink", course: "drink", ingredients: lines, steps: ["Mix."], drink: { type: "cocktail" }
  }, { id: "a-drink" }).ingredients);
  assert.equal(spirit(["30 ml gin", "30 ml Campari", "30 ml sweet vermouth"]), "gin");
  assert.equal(spirit(["15 ml triple sec", "45 ml tequila", "30 ml lime juice"]), "tequila");
  assert.equal(spirit(["2 oz bourbon", "1 tsp sugar"]), "whisky");
  assert.equal(spirit(["120 ml prosecco", "60 ml Aperol", "soda water"]), "sparkling-wine");
  assert.equal(spirit(["50 ml Kahlúa", "50 ml cream"]), "liqueur");
  assert.equal(spirit(["200 ml orange juice", "ice"]), null);
});

test("fridge matching: words, plurals, synonyms, cupboard, spices and ranking", () => {
  assert.deepEqual(ingredientWords("1 (400g) tin of Chopped Tomatoes"), ["tomato"]);
  assert.deepEqual(ingredientWords("3 Zucchini, sliced"), ["courgette"]);
  assert.deepEqual(ingredientWords("2 boneless chicken thighs"), ["chicken", "thigh"]);
  const recipe = (id, lines) => ({ id, course: "main", ...normalizeRecipe({ title: id, course: "main", ingredients: lines, steps: ["Cook."] }, { id }) });
  const recipes = [
    recipe("omelette", ["3 eggs", "20 g butter", "salt and freshly ground black pepper", "chives, to serve"]),
    recipe("spinach-eggs", ["200 g spinach", "4 eggs", "1 tsp ground cumin", "2 tbsp olive oil"]),
    recipe("curry", ["500 g chicken thighs", "400 ml coconut milk", "1 onion"]),
    recipe("salad", ["1 lettuce", "2 tomatoes"])
  ];
  const fridge = [{ name: "eggs", useBy: null }, { name: "butter", useBy: null }, { name: "spinach", useBy: "2026-12-18" }, { name: "chicken", useBy: null }];
  const found = fridgeMatches(recipes, fridge, ["salt", "oil", "spices"], "2026-12-17");
  assert.deepEqual(found.map((match) => [match.id, match.missing.length]), [["spinach-eggs", 0], ["omelette", 0], ["curry", 2]]);
  assert.deepEqual(found[0].soon, ["spinach"]);
  assert.deepEqual(found[2].missing, ["coconut milk", "onion"]);
  // Without "spices" in the cupboard, the cumin is missing.
  assert.deepEqual(fridgeMatches(recipes, fridge, ["salt", "oil"], "2026-12-17").find((match) => match.id === "spinach-eggs").missing, ["ground cumin"]);
  // "chicken thighs" does not cover "chicken breast".
  assert.equal(fridgeMatches([recipe("breast", ["2 chicken breasts"])], [{ name: "chicken thighs" }], [], "2026-12-17").length, 0);
});

test("fridge: a shared list both people change, anybody reads; cupboard starts with staples", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("pancakes", PANCAKES);
  repo.commit("first");
  await sync(baseUrl);

  let { body: data } = await call(baseUrl, "/api/fridge", carol);
  assert.ok(data.cupboard.some((item) => item.name === "salt"));
  assert.deepEqual(data.fridge, []);
  assert.equal((await call(baseUrl, "/api/fridge", carol, { method: "POST", body: { name: "eggs" } })).status, 403);
  assert.equal((await call(baseUrl, "/api/fridge", bob, { method: "POST", body: { name: "  " } })).status, 400);
  assert.equal((await call(baseUrl, "/api/fridge", bob, { method: "POST", body: { name: "milk", useBy: "soon" } })).status, 400);
  assert.equal((await call(baseUrl, "/api/fridge", bob, { method: "POST", body: { name: "Eggs" } })).status, 201);
  assert.equal((await call(baseUrl, "/api/fridge", alice, { method: "POST", body: { name: "milk", useBy: "2026-12-20" } })).status, 201);
  ({ body: data } = await call(baseUrl, "/api/fridge", carol));
  assert.deepEqual(data.fridge.map((item) => [item.name, item.useBy]), [["eggs", null], ["milk", "2026-12-20"]]);
  assert.deepEqual(data.matches.map((match) => [match.id, match.missing]), [["pancakes", []]]);
  const eggs = data.fridge.find((item) => item.name === "eggs");
  assert.equal((await call(baseUrl, `/api/fridge/${eggs.id}`, alice, { method: "DELETE" })).status, 200);
  assert.equal((await call(baseUrl, "/api/fridge", bob, { method: "DELETE" })).status, 200);
  ({ body: data } = await call(baseUrl, "/api/fridge", bob));
  assert.deepEqual(data.fridge, []);
  assert.ok(data.cupboard.length > 0);
});

test("ingredients to discover: kinds and the recipes that use them", async (t) => {
  const { baseUrl, repo } = await startApp(t);
  repo.write("country-loaf", { ...BREAD, ingredients: ["500 g strong bread flour", "350 g water", "100 g sourdough starter", "10 g salt"] });
  repo.write("pineapple-pork", { ...CURRY, title: "Pineapple pork", ingredients: ["1 pineapple", "500 g pork shoulder", "2 tbsp peanut butter", "4 slices ham"] });
  repo.commit("first");
  await sync(baseUrl);
  const { body: data } = await call(baseUrl, "/api/ingredients", carol);
  assert.ok(data.kinds.some((kind) => kind.id === "flower"));
  assert.ok(data.ingredients.every((entry) => data.kinds.some((kind) => kind.id === entry.kind)));
  assert.deepEqual(data.ingredients.find((entry) => entry.name === "Strong bread flour").recipes, ["country-loaf"]);
  assert.deepEqual(data.ingredients.find((entry) => entry.name === "Rose water").recipes, []);
  const find = (name) => data.ingredients.find((entry) => entry.name === name);
  // From the start of a word, and whole words: no apple in pineapple, no pea in peanut.
  assert.deepEqual(find("Pineapple").recipes, ["pineapple-pork"]);
  assert.deepEqual(find("Apples").recipes, []);
  assert.deepEqual(find("Peas").recipes, []);
  assert.deepEqual(find("Peanuts").recipes, ["pineapple-pork"]);
  assert.deepEqual(find("Pork leg (ham)").recipes, ["pineapple-pork"]);
  // Cuts of meat name the part of the animal their drawing lights up.
  assert.equal(find("Pork shoulder").kind, "pork");
  assert.equal(find("Pork shoulder").cut, "shoulder");
  assert.deepEqual(find("Pork shoulder").recipes, ["pineapple-pork"]);
  assert.equal(find("Saffron").cut, null);
  assert.equal(new Set(data.ingredients.map((entry) => entry.name)).size, data.ingredients.length);
});

test("wine: ratings and notes per person, wishes, added bottles, recommendations", async (t) => {
  const { baseUrl } = await startApp(t);
  let { body: data } = await call(baseUrl, "/api/wines?for=both", carol);
  assert.ok(data.wines.length >= 50);
  assert.ok(data.wines.every((item) => data.styles.some((style) => style.id === item.style) && item.saq.startsWith("https://www.saq.com/")));
  assert.equal(new Set(data.wines.map((item) => item.id)).size, data.wines.length);
  // No stars yet: a first tour, one wine per style.
  assert.equal(new Set(data.recommendations.items.map((pick) => data.wines.find((item) => item.id === pick.id).style)).size, data.styles.length);

  const rate = (who, id, body) => call(baseUrl, `/api/wines/${id}/rating`, who, { method: "PUT", body });
  assert.equal((await rate(carol, "catena-malbec", { stars: 5 })).status, 403);
  assert.equal((await rate(bob, "catena-malbec", { stars: 6 })).status, 400);
  assert.equal((await rate(bob, "no-such-wine", { stars: 4 })).status, 404);
  assert.equal((await call(baseUrl, "/api/wines/catena-malbec/wish", bob, { method: "PUT", body: { wish: true } })).status, 200);
  assert.equal((await rate(bob, "catena-malbec", { stars: 5, note: "Velvety, with steak.", day: "2026-12-17" })).status, 200);
  assert.equal((await rate(bob, "mateus-rose", { stars: 1 })).status, 200);
  assert.equal((await rate(alice, "fevre-chablis", { stars: 4 })).status, 200);

  ({ body: data } = await call(baseUrl, "/api/wines?for=user2", alice));
  const malbec = data.wines.find((item) => item.id === "catena-malbec");
  assert.deepEqual(malbec.ratings.user2, { stars: 5, note: "Velvety, with steak.", day: "2026-12-17" });
  assert.equal(malbec.wish.user2, false); // tasted: off the want-to-try list
  const picks = data.recommendations.items.map((pick) => pick.id);
  assert.ok(!picks.includes("catena-malbec") && !picks.includes("mateus-rose"));
  assert.ok(picks.slice(0, 3).every((id) => data.wines.find((item) => item.id === id).style === "full-red"), picks.join());
  assert.ok(!picks.some((id) => data.wines.find((item) => item.id === id).style === "rose"));
  assert.match(data.recommendations.items[0].reasons.join(" "), /Catena Malbec/);

  // A bottle added by one person: both rate it, only that person removes it.
  assert.equal((await call(baseUrl, "/api/wines", bob, { method: "POST", body: { producer: "Domaine X", name: "Blanc", style: "nope" } })).status, 400);
  const added = await call(baseUrl, "/api/wines", bob, { method: "POST", body: { producer: "Domaine X", name: "Blanc", style: "crisp-white", country: "Canada", grapes: "Vidal, Seyval Blanc", price: 1 } });
  assert.equal(added.status, 201);
  assert.equal((await rate(alice, added.body.id, { stars: 3 })).status, 200);
  assert.equal((await call(baseUrl, `/api/wines/${added.body.id}`, alice, { method: "DELETE" })).status, 403);
  assert.equal((await call(baseUrl, "/api/wines/catena-malbec", bob, { method: "DELETE" })).status, 404);
  ({ body: data } = await call(baseUrl, "/api/wines", bob));
  assert.deepEqual(data.wines.find((item) => item.id === added.body.id).grapes, ["Vidal", "Seyval Blanc"]);
  assert.equal((await call(baseUrl, `/api/wines/${added.body.id}`, bob, { method: "DELETE" })).status, 200);
  ({ body: data } = await call(baseUrl, "/api/wines", bob));
  assert.ok(!data.wines.some((item) => item.id === added.body.id));
});
