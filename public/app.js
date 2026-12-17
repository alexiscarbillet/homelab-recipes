import { ANIMALS, cutDrawing } from "./cuts.js";

const $ = (id) => document.getElementById(id);

const COURSE_LABELS = {
  breakfast: "Breakfast", starter: "Starter", soup: "Soup", salad: "Salad", main: "Main", side: "Side",
  basics: "Basics", bread: "Bread", pastry: "Pastry", dessert: "Dessert", drink: "Drink"
};
const DIFFICULTY_LABELS = { easy: "Easy", intermediate: "Intermediate", advanced: "Advanced", project: "Project" };
const DIFFICULTY_HINTS = {
  easy: "Easy", intermediate: "Some practice helps", advanced: "A challenge", project: "A project: long, or over several days"
};
const DRINK_LABELS = {
  cocktail: "Cocktail", mocktail: "Mocktail", spirit: "Spirit", wine: "Wine", beer: "Beer", cider: "Cider",
  tea: "Tea", coffee: "Coffee", chocolate: "Hot chocolate", smoothie: "Smoothie", juice: "Juice", other: "Other"
};
const WEIGHTS = new Set(["g", "kg", "mg", "ml", "cl", "dl", "l", "oz", "lb"]);

let me = null;
let people = [];
let recipes = [];
let lists = [];
let sync = null;
let current = null;        // the recipe shown
let scale = 1;             // servings multiplier on the recipe page
let mode = "recipes";      // the list shown: "recipes" (all food), "pastry" (with cakes), "bread" or "drinks"
// Cakes are mostly filed as desserts: the Pastry tab takes them in by their name.
const CAKE = /\b(cakes?|g[aâ]teaux?|tortes?|cheesecakes?|brownies?|muffins?|cupcakes?|sponge|roulade|bundt|madeleines?|financiers?|friands?|lamingtons?|swiss roll|battenberg)\b/i;
const isPastry = (recipe) => recipe.course === "pastry" || (recipe.course === "dessert" && CAKE.test(recipe.title));
const modeOf = (recipe) => recipe.course === "drink" ? "drinks" : isPastry(recipe) ? "pastry" : recipe.course === "bread" ? "bread" : "recipes";
const MODES = {
  recipes: { path: "/", title: "Recipes", one: "recipe", many: "recipes", search: "Search a dish, an ingredient, a cuisine…" },
  pastry: { path: "/pastry", title: "Pastry and cakes", one: "pastry", many: "pastries and cakes", search: "Search a pastry, a cake, a technique…" },
  bread: { path: "/bread", title: "Bread", one: "bread", many: "breads", search: "Search a bread, a flour, a technique…" },
  drinks: { path: "/drinks", title: "Drinks", one: "drink", many: "drinks", search: "Search a drink, a spirit, a tea…" }
};
let todayData = null;      // the recipe, drink and ingredient of the day
let suggestFor = null;     // whose suggestions: user1, user2 or both
let ingredientData = null; // the Ingredients section (GET /api/ingredients), loaded once
let fridgeData = null;     // the fridge, the cupboard and the recipes they make (GET /api/fridge)
const PAGE = 60;           // cards drawn at a time in the list
let limit = PAGE;          // cards drawn now; back to PAGE when the filters change
const done = new Set();    // ingredients ticked on the recipe page
const filters = { search: "", show: "all", course: "", type: "", spirit: "", alcohol: "", cuisine: "", difficulty: "", time: "", sort: "title" };

// ---------------------------------------------------------------- helpers

function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

function button(label, className, handler, attributes = {}) {
  const node = make("button", className, label);
  node.type = "button";
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.addEventListener("click", handler);
  return node;
}

function option(value, label, selected = false) {
  const node = make("option", "", label);
  node.value = value;
  node.selected = selected;
  return node;
}

async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new Error(data?.error ?? `Request failed (${response.status}).`);
  return data;
}

function showMessage(node, message) {
  node.textContent = message;
  node.hidden = !message;
}

const pageError = (error) => showMessage($("page-error"), error ? error.message ?? String(error) : "");
const nameOf = (person) => people.find(({ id }) => id === person)?.name ?? person;
const tagLabel = (tag) => tag.charAt(0).toUpperCase() + tag.slice(1).replace(/-/g, " ");
const SPIRIT_LABELS = {
  gin: "Gin", vodka: "Vodka", rum: "Rum", cachaca: "Cachaça", tequila: "Tequila", mezcal: "Mezcal", whisky: "Whisky",
  brandy: "Brandy", pisco: "Pisco", sake: "Sake", absinthe: "Anise spirits", "sparkling-wine": "Sparkling wine", wine: "Wine",
  beer: "Beer", cider: "Cider", vermouth: "Vermouth", liqueur: "Liqueur"
};
const spiritLabel = (spirit) => SPIRIT_LABELS[spirit] ?? tagLabel(spirit);
const canWrite = () => Boolean(me?.person);

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const formatDay = (day) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  .format(new Date(`${day}T12:00:00Z`));

function duration(minutes) {
  if (minutes === null || minutes === undefined) return "";
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 1440) {
    const days = Math.round(minutes / 144) / 10;
    return `${days} day${days === 1 ? "" : "s"}`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest}` : `${hours} h`;
}

// The time a recipe takes: its total, or preparation plus cooking.
const timeOf = (recipe) => recipe.totalMinutes ?? ((recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0) || null);

function average(ratings) {
  const values = Object.values(ratings).filter((value) => value !== null);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

// Quantities after scaling: whole grams and millilitres, quarters and thirds for spoons and cups.
function formatQty(qty, unit) {
  if (WEIGHTS.has(unit)) {
    if (qty >= 100) return String(Math.round(qty / 5) * 5);
    if (qty >= 10) return String(Math.round(qty));
    return String(Math.round(qty * 10) / 10);
  }
  let whole = Math.floor(qty + 1e-9);
  const fraction = qty - whole;
  const marks = [[0, ""], [0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"], [1, ""]];
  let [value, mark] = marks.reduce((best, entry) => Math.abs(entry[0] - fraction) < Math.abs(best[0] - fraction) ? entry : best);
  if (value === 1) whole += 1;
  if (whole === 0 && !mark) return String(Math.round(qty * 100) / 100);
  return whole ? `${whole}${mark ? ` ${mark}` : ""}` : mark;
}

function ingredientText(item, factor = 1) {
  let amount = "";
  if (item.qty !== null) {
    amount = formatQty(item.qty * factor, item.unit);
    if (item.qtyMax) amount += `–${formatQty(item.qtyMax * factor, item.unit)}`;
  }
  return [amount, item.unit, item.item].filter(Boolean).join(" ");
}

function stars(value) {
  const node = make("span", "stars");
  const full = Math.round(value ?? 0);
  node.textContent = "★".repeat(full) + "☆".repeat(5 - full);
  node.setAttribute("aria-label", value === null ? "Not rated" : `${Math.round(value * 10) / 10} out of 5`);
  return node;
}

// ---------------------------------------------------------------- routing

const VIEWS = ["browse", "recipe", "editor", "for-you", "survey", "pairings", "fridge", "ingredients", "wine"];

function show(view, tab = null) {
  for (const id of VIEWS) $(id).hidden = id !== view;
  $("today").hidden = !(view === "browse" && mode === "recipes" && todayData?.recipe);
  for (const name of ["recipes", "pastry", "bread", "drinks", "wine", "fridge", "ingredients", "for-you", "pairings"]) {
    const link = $(`tab-${name}`);
    if (name === tab) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
}

// The list of recipes or drinks with only the given filters, from a tag on a recipe page.
function browseWith(target, patch) {
  mode = target;
  limit = PAGE;
  Object.assign(filters, { search: "", show: "all", course: "", type: "", spirit: "", alcohol: "", cuisine: "", difficulty: "", time: "" }, patch);
  go(MODES[target].path);
}

function browse(nextMode) {
  if (mode !== nextMode) {
    mode = nextMode;
    limit = PAGE;
    Object.assign(filters, { course: "", type: "", spirit: "", alcohol: "", cuisine: "", difficulty: "" });
  }
  show("browse", nextMode);
  renderBrowse();
  if (nextMode === "recipes") loadToday();
}

async function route() {
  pageError(null);
  closeCook();
  const hash = location.hash.replace(/^#/, "") || "/";
  let match;
  if (hash === "/" || hash === "") return browse("recipes");
  if (hash === "/drinks") return browse("drinks");
  if (hash === "/pastry") return browse("pastry");
  if (hash === "/bread") return browse("bread");
  if (hash === "/wine") {
    show("wine", "wine");
    return loadWines();
  }
  if (hash === "/fridge") {
    show("fridge", "fridge");
    return loadFridge();
  }
  if (hash === "/ingredients") {
    show("ingredients", "ingredients");
    return renderIngredients();
  }
  if (hash === "/for-you") {
    show("for-you", "for-you");
    return renderSuggestions();
  }
  if (hash === "/survey") {
    if (!canWrite()) return go("/for-you");
    show("survey", "for-you");
    return openSurvey();
  }
  if (hash === "/pairings") return show("pairings", "pairings");
  if (hash === "/new") {
    if (!canWrite()) return go("/");
    show("editor", mode);
    openEditor(null);
    if (mode !== "recipes") {
      $("f-course").value = { drinks: "drink", pastry: "pastry", bread: "bread" }[mode];
      toggleDrinkFields();
    }
    return;
  }
  if ((match = hash.match(/^\/r\/([^/]+)(\/edit|\/cook)?$/))) {
    const id = decodeURIComponent(match[1]);
    try {
      if (!current || current.id !== id) {
        current = (await request(`/api/recipes/${encodeURIComponent(id)}`)).recipe;
        scale = 1;
        done.clear();
      }
    } catch (error) {
      browse("recipes");
      return pageError(error);
    }
    if (match[2] === "/edit") {
      show("editor", modeOf(current));
      return openEditor(current);
    }
    show("recipe", modeOf(current));
    renderRecipe();
    if (match[2] === "/cook") openCook();
    return;
  }
  go("/");
}

const go = (path) => { location.hash = `#${path}`; };
window.addEventListener("hashchange", route);

// ---------------------------------------------------------------- the collection

function fillSelect(select, entries, value) {
  select.replaceChildren(...entries.map(([key, label]) => option(key, label, key === value)));
}

// The recipes of the current tab: food, or drinks.
const inMode = (recipe) => mode === "recipes" ? recipe.course !== "drink"
  : mode === "pastry" ? isPastry(recipe) : mode === "bread" ? recipe.course === "bread" : recipe.course === "drink";

function renderFilters() {
  const shown = recipes.filter(inMode);
  const cuisines = [...new Set(shown.flatMap((recipe) => recipe.cuisines))].sort();
  const courses = Object.keys(COURSE_LABELS).filter((course) => course !== "drink" && shown.some((recipe) => recipe.course === course));
  const types = Object.keys(DRINK_LABELS).filter((type) => shown.some((recipe) => recipe.drinkType === type));
  fillSelect($("filter-type"), [["", "All"], ...types.map((type) => [type, DRINK_LABELS[type]])], filters.type);
  const spirits = Object.keys(SPIRIT_LABELS).filter((spirit) => shown.some((recipe) => recipe.spirit === spirit));
  fillSelect($("filter-spirit"), [["", "All"], ...spirits.map((spirit) => [spirit, SPIRIT_LABELS[spirit]])], filters.spirit);
  $("spirit-field").hidden = mode !== "drinks";
  $("filter-alcohol").value = filters.alcohol;
  $("course-field").hidden = mode === "drinks" || mode === "bread";
  $("type-field").hidden = mode !== "drinks";
  $("alcohol-field").hidden = mode !== "drinks";
  fillSelect($("filter-show"), [
    ["all", "All recipes"], ["favorites", "My favorites"],
    ...lists.map((list) => [`list:${list.id}`, `${list.name} (${list.count})`])
  ], filters.show);
  fillSelect($("filter-course"), [["", "All"], ...courses.map((course) => [course, COURSE_LABELS[course]])], filters.course);
  fillSelect($("filter-cuisine"), [["", "All"], ...cuisines.map((cuisine) => [cuisine, tagLabel(cuisine)])], filters.cuisine);
  fillSelect($("filter-difficulty"), [["", "All"], ...Object.entries(DIFFICULTY_LABELS)], filters.difficulty);
  $("filter-time").value = filters.time;
  $("sort").value = filters.sort;
  $("search").value = filters.search;
  $("known-cuisines").replaceChildren(...[...new Set(recipes.flatMap((recipe) => recipe.cuisines))].sort().map((cuisine) => option(cuisine, "")));
  $("filter-show").parentElement.hidden = !canWrite();
}

function matches(recipe) {
  if (!inMode(recipe)) return false;
  if (mode === "drinks" && filters.type && recipe.drinkType !== filters.type) return false;
  if (mode === "drinks" && filters.spirit && recipe.spirit !== filters.spirit) return false;
  if (mode === "drinks" && filters.alcohol && recipe.alcoholic !== (filters.alcohol === "yes")) return false;
  if (filters.show === "favorites" && !recipe.favorite) return false;
  if (filters.show.startsWith("list:") && !recipe.lists.includes(filters.show.slice(5))) return false;
  if (filters.course && recipe.course !== filters.course) return false;
  if (filters.cuisine && !recipe.cuisines.includes(filters.cuisine)) return false;
  if (filters.difficulty && recipe.difficulty !== filters.difficulty) return false;
  if (filters.time && !(timeOf(recipe) !== null && timeOf(recipe) <= Number(filters.time))) return false;
  if (filters.search) {
    const words = filters.search.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.every((word) => recipe.search.includes(word))) return false;
  }
  return true;
}

const SORTS = {
  title: (a, b) => a.title.localeCompare(b.title),
  rating: (a, b) => (average(b.ratings) ?? -1) - (average(a.ratings) ?? -1) || a.title.localeCompare(b.title),
  new: (a, b) => b.createdAt.localeCompare(a.createdAt),
  quick: (a, b) => (timeOf(a) ?? 1e9) - (timeOf(b) ?? 1e9) || a.title.localeCompare(b.title),
  untried: (a, b) => a.cooked.times - b.cooked.times || a.title.localeCompare(b.title)
};

function card(recipe) {
  const link = make("a", "card");
  link.href = `#/r/${encodeURIComponent(recipe.id)}`;
  link.title = recipe.title;
  const picture = make("div", `card-photo course-${recipe.course}`);
  if (recipe.photo) {
    const image = make("img");
    image.src = recipe.photo;
    image.alt = "";
    image.loading = "lazy";
    picture.append(image);
  } else {
    picture.append(make("span", "card-initial", recipe.title.charAt(0)));
  }
  if (recipe.favorite) picture.append(make("span", "card-heart", "♥"));
  link.append(picture);
  const body = make("div", "card-body");
  body.append(make("p", "card-meta", [recipe.course === "drink" ? DRINK_LABELS[recipe.drinkType] ?? "Drink" : COURSE_LABELS[recipe.course],
    ...(recipe.spirit ? [spiritLabel(recipe.spirit)] : []), ...recipe.cuisines.slice(0, 2).map(tagLabel)].join(" · ")));
  body.append(make("h3", "", recipe.title));
  const facts = make("p", "card-facts");
  const time = timeOf(recipe);
  if (time) facts.append(make("span", "", `⏱ ${duration(time)}`));
  if (recipe.course === "drink") {
    if (recipe.alcoholic === false) facts.append(make("span", "level level-easy", "No alcohol"));
  } else {
    facts.append(make("span", `level level-${recipe.difficulty}`, DIFFICULTY_LABELS[recipe.difficulty]));
  }
  const rated = average(recipe.ratings);
  if (rated !== null) facts.append(stars(rated));
  if (recipe.cooked.times) facts.append(make("span", "", `Made ${recipe.cooked.times}×`));
  body.append(facts);
  link.append(body);
  return link;
}

function renderSyncNote() {
  const note = $("sync-note");
  if (!sync || (!sync.failing && !(sync.invalid?.length) && recipes.length)) {
    note.hidden = true;
    return;
  }
  const parts = [];
  if (!recipes.length) parts.push("No recipes yet: they arrive from the content repository at the next sync.");
  if (sync.failing) parts.push(`The last sync failed${sync.error ? `: ${sync.error}` : "."}`);
  if (sync.invalid?.length) parts.push(`${sync.invalid.length} recipe file(s) skipped: ${sync.invalid.map((entry) => `${entry.id} (${entry.error})`).join("; ")}`);
  note.replaceChildren(make("span", "", parts.join(" ")));
  if (me.role === "admin") note.append(" ", button("Sync now", "text-button", syncNow));
  note.hidden = false;
}

async function syncNow() {
  try {
    ({ sync } = await request("/api/sync", { method: "POST" }));
    await loadRecipes();
    renderBrowse();
  } catch (error) {
    pageError(error);
  }
}

function renderBrowse() {
  renderFilters();
  renderSyncNote();
  const all = recipes.filter(inMode);
  const shown = all.filter(matches).sort(SORTS[filters.sort]);
  const words = MODES[mode];
  $("browse-title").textContent = words.title;
  $("search").placeholder = words.search;
  $("browse-count").textContent = shown.length === all.length
    ? `${all.length} ${all.length === 1 ? words.one : words.many}`
    : `${shown.length} of ${all.length}`;
  $("add-recipe").hidden = !canWrite();
  $("manage-lists").hidden = !canWrite();
  const empty = filters.show !== "all" && !shown.length
    ? "Nothing here yet: open a recipe and use ♡ or Lists."
    : "No recipe matches. Try fewer filters.";
  $("cards").replaceChildren(...(shown.length ? shown.slice(0, limit).map(card) : all.length ? [make("p", "empty", empty)]
    : mode !== "recipes" && recipes.length ? [make("p", "empty", `No ${words.many} yet.`)] : []));
  const more = $("show-more");
  more.hidden = shown.length <= limit;
  more.textContent = `Show more (${shown.length - limit} left)`;
}

$("show-more").addEventListener("click", () => {
  limit += PAGE * 2;
  renderBrowse();
});

async function loadRecipes() {
  const data = await request("/api/recipes");
  recipes = data.recipes;
  lists = data.lists;
  sync = data.sync;
}

for (const [id, key] of [["filter-show", "show"], ["filter-course", "course"], ["filter-type", "type"], ["filter-spirit", "spirit"], ["filter-alcohol", "alcohol"], ["filter-cuisine", "cuisine"], ["filter-difficulty", "difficulty"], ["filter-time", "time"], ["sort", "sort"]]) {
  $(id).addEventListener("change", () => {
    filters[key] = $(id).value;
    limit = PAGE;
    renderBrowse();
  });
}
$("search").addEventListener("input", () => {
  filters.search = $("search").value.trim();
  limit = PAGE;
  renderBrowse();
});
$("clear-filters").addEventListener("click", () => {
  Object.assign(filters, { search: "", show: "all", course: "", type: "", spirit: "", alcohol: "", cuisine: "", difficulty: "", time: "" });
  limit = PAGE;
  renderBrowse();
});
$("add-recipe").addEventListener("click", () => go("/new"));

// ---------------------------------------------------------------- one recipe

// Keeps the list page in step with a change made on the recipe page.
function updateSummary(changes) {
  recipes = recipes.map((recipe) => recipe.id === current.id ? { ...recipe, ...changes } : recipe);
}

function setCurrent(recipe) {
  current = recipe;
  updateSummary({ ratings: recipe.ratings, favorite: recipe.favorite, lists: recipe.lists, photo: recipe.photo,
    cooked: { times: recipe.cooked.length, last: recipe.cooked[0]?.day ?? null } });
  renderRecipe();
}

function ratingRow() {
  const row = make("div", "rating-row");
  if (canWrite()) {
    const mine = current.ratings[me.person];
    const group = make("div", "rate");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Your rating");
    group.append(make("span", "rate-label", "Your rating"));
    for (let value = 1; value <= 5; value += 1) {
      group.append(button(mine !== null && value <= mine ? "★" : "☆", "star", () => rate(mine === value ? null : value),
        { "aria-label": `${value} star${value === 1 ? "" : "s"}`, "aria-pressed": String(mine === value) }));
    }
    row.append(group);
  }
  for (const person of ["user1", "user2"]) {
    if (person === me.person) continue;
    const value = current.ratings[person];
    const entry = make("span", "other-rating", `${nameOf(person)}: `);
    entry.append(value === null ? make("span", "muted", "not rated") : stars(value));
    row.append(entry);
  }
  return row;
}

function actionsRow() {
  const row = make("div", "recipe-actions");
  if (canWrite()) {
    row.append(button(current.favorite ? "♥ Favorite" : "♡ Favorite", `button${current.favorite ? " button-on" : ""}`, toggleFavorite,
      { "aria-pressed": String(current.favorite) }));
    const inLists = lists.filter((list) => current.lists.includes(list.id)).map((list) => list.name);
    row.append(button(inLists.length ? `Lists: ${inLists.join(", ")}` : "Add to a list", "button", () => openLists(current)));
  }
  row.append(button("Cook", "button button-primary", () => go(`/r/${encodeURIComponent(current.id)}/cook`)));
  if (canWrite()) row.append(button("Edit", "text-button", () => go(`/r/${encodeURIComponent(current.id)}/edit`)));
  if (canWrite() && current.origin === "repo" && current.editedAt) {
    row.append(button("Undo our changes", "text-button", resetRecipe));
  }
  if (canWrite() && current.origin === "app") row.append(button("Delete", "text-button text-button-danger", deleteRecipe));
  return row;
}

function ingredientsBlock() {
  const block = make("section", "ingredients");
  const head = make("div", "section-head");
  head.append(make("h2", "", "Ingredients"));
  if (current.servings) {
    const servings = Math.max(1, Math.round(current.servings * scale));
    const scaler = make("div", "scaler");
    scaler.append(
      button("−", "button button-small", () => setServings(servings - 1), { "aria-label": "Fewer servings" }),
      make("span", "", `${servings} ${current.servingsLabel || (servings === 1 ? "serving" : "servings")}`),
      button("+", "button button-small", () => setServings(servings + 1), { "aria-label": "More servings" })
    );
    head.append(scaler);
  }
  block.append(head);
  current.ingredients.forEach((group, groupIndex) => {
    if (group.group) block.append(make("h3", "group-title", group.group));
    const list = make("ul", "ingredient-list");
    group.items.forEach((item, index) => {
      const key = `${groupIndex}.${index}`;
      const line = make("li", done.has(key) ? "done" : "");
      const label = make("label");
      const box = make("input");
      box.type = "checkbox";
      box.checked = done.has(key);
      box.addEventListener("change", () => {
        if (box.checked) done.add(key); else done.delete(key);
        line.className = box.checked ? "done" : "";
      });
      const text = make("span", "", ingredientText(item, scale));
      if (item.note) text.append(make("span", "muted", `, ${item.note}`));
      label.append(box, text);
      line.append(label);
      list.append(line);
    });
    block.append(list);
  });
  return block;
}

function stepsBlock() {
  const block = make("section", "steps");
  block.append(make("h2", "", "Steps"));
  let number = 0;
  for (const group of current.steps) {
    if (group.group) block.append(make("h3", "group-title", group.group));
    const list = make("ol", "step-list");
    list.start = number + 1;
    for (const step of group.items) {
      number += 1;
      list.append(make("li", "", step));
    }
    block.append(list);
  }
  return block;
}

function cookedBlock() {
  const block = make("section", "side-block");
  block.append(make("h2", "", "Made it"));
  if (!current.cooked.length) block.append(make("p", "muted", "Not made yet."));
  const list = make("ul", "log");
  for (const entry of current.cooked) {
    const line = make("li");
    line.append(make("strong", "", `${formatDay(entry.day)} · ${nameOf(entry.person)}`));
    if (entry.note) line.append(make("p", "", entry.note));
    const shots = current.photos.filter((photo) => photo.cookedId === entry.id);
    if (shots.length) {
      const strip = make("div", "photo-strip");
      for (const photo of shots) strip.append(thumbnail(photo));
      line.append(strip);
    }
    if (entry.person === me.person) line.append(button("Remove", "text-button", () => removeCooked(entry)));
    list.append(line);
  }
  block.append(list);
  if (canWrite()) {
    const form = make("form", "stack-form");
    const day = make("input");
    day.type = "date";
    day.value = today();
    day.required = true;
    day.setAttribute("aria-label", "Day");
    const note = make("textarea");
    note.rows = 2;
    note.maxLength = 500;
    note.placeholder = "How it went, what you changed (optional)";
    const pictureLabel = make("label", "file-pick", "📷 Add a photo (optional)");
    const picture = make("input");
    picture.type = "file";
    picture.accept = "image/*";
    picture.addEventListener("change", () => {
      pictureLabel.firstChild.textContent = picture.files[0] ? `📷 ${picture.files[0].name}` : "📷 Add a photo (optional)";
    });
    pictureLabel.append(picture);
    const submit = make("button", "button", "I made it");
    submit.type = "submit";
    form.append(day, note, pictureLabel, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        let recipe = (await request(`/api/recipes/${encodeURIComponent(current.id)}/cooked`, { method: "POST", body: { day: day.value, note: note.value } })).recipe;
        if (picture.files[0]) {
          const entry = recipe.cooked.find((item) => item.person === me.person && item.day === day.value);
          recipe = await uploadPhoto(picture.files[0], { cooked: entry?.id });
        }
        setCurrent(recipe);
      } catch (error) {
        pageError(error);
      } finally {
        submit.disabled = false;
      }
    });
    block.append(form);
  }
  return block;
}

// ---------------------------------------------------------------- photos

// The photo is drawn again at most 2000 px wide or high and saved as JPEG: smaller to send and
// store, and without the camera's metadata (place, phone).
async function shrink(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const factor = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * factor);
  canvas.height = Math.round(bitmap.height * factor);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.75, 0.6]) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 3.8 * 1024 * 1024) return blob;
  }
  throw new Error("This photo is too large, even made smaller.");
}

async function uploadPhoto(file, { caption = "", cooked } = {}) {
  let blob;
  try {
    blob = await shrink(file);
  } catch (error) {
    throw new Error(error.message?.includes("too large") ? error.message : "This file could not be read as a photo.");
  }
  const query = new URLSearchParams({ caption });
  if (cooked) query.set("cooked", cooked);
  const response = await fetch(`/api/recipes/${encodeURIComponent(current.id)}/photos?${query}`, {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "image/jpeg" }, body: blob
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error ?? `Upload failed (${response.status}).`);
  return data.recipe;
}

function thumbnail(photo) {
  const node = button("", "thumb", () => openPhoto(photo), { "aria-label": photo.caption || "Open the photo" });
  const image = make("img");
  image.src = photo.url;
  image.alt = "";
  image.loading = "lazy";
  node.append(image);
  return node;
}

function photosBlock() {
  const block = make("section", "side-block");
  block.append(make("h2", "", "Photos"));
  if (current.photos.length) {
    const grid = make("div", "photo-grid");
    for (const photo of current.photos) grid.append(thumbnail(photo));
    block.append(grid);
  } else {
    block.append(make("p", "muted", canWrite() ? "Take a picture while cooking: the first one becomes the recipe's picture." : "No photos yet."));
  }
  if (canWrite()) {
    const form = make("form", "stack-form");
    const pick = make("label", "file-pick", "📷 Choose or take a photo");
    const file = make("input");
    file.type = "file";
    file.accept = "image/*";
    pick.append(file);
    const caption = make("input");
    caption.maxLength = 200;
    caption.placeholder = "Caption (optional)";
    caption.setAttribute("aria-label", "Caption");
    const submit = make("button", "button", "Add the photo");
    submit.type = "submit";
    submit.disabled = true;
    file.addEventListener("change", () => {
      submit.disabled = !file.files[0];
      pick.firstChild.textContent = file.files[0] ? `📷 ${file.files[0].name}` : "📷 Choose or take a photo";
    });
    form.append(pick, caption, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      submit.textContent = "Sending…";
      try {
        setCurrent(await uploadPhoto(file.files[0], { caption: caption.value }));
      } catch (error) {
        pageError(error);
        submit.disabled = false;
        submit.textContent = "Add the photo";
      }
    });
    block.append(form);
  }
  return block;
}

function openPhoto(photo) {
  $("photo-full").src = photo.url;
  $("photo-caption").textContent = photo.caption;
  $("photo-caption").hidden = !photo.caption;
  $("photo-meta").textContent = `${nameOf(photo.person)}, ${formatDay(photo.createdAt.slice(0, 10))}${current.cover === photo.id ? " · the recipe's picture" : ""}`;
  const actions = [];
  const act = async (call) => {
    try {
      setCurrent(await call());
      $("photo-dialog").close();
    } catch (error) {
      $("photo-dialog").close();
      pageError(error);
    }
  };
  if (canWrite() && current.cover !== photo.id) {
    actions.push(button("Use as the recipe's picture", "button", () => act(async () =>
      (await request(`/api/recipes/${encodeURIComponent(current.id)}/cover`, { method: "PUT", body: { photo: photo.id } })).recipe)));
  }
  if (photo.person === me.person) {
    actions.push(button("Caption", "text-button", () => {
      const value = prompt("Caption", photo.caption);
      if (value !== null) act(async () => (await request(`/api/photos/${photo.id}`, { method: "PUT", body: { caption: value } })).recipe);
    }));
    actions.push(button("Delete", "text-button text-button-danger", () => {
      if (confirm("Delete this photo?")) act(async () => (await request(`/api/photos/${photo.id}`, { method: "DELETE" })).recipe);
    }));
  }
  actions.push(button("Close", "button button-primary", () => $("photo-dialog").close()));
  $("photo-actions").replaceChildren(...actions);
  $("photo-dialog").showModal();
}
$("photo-dialog").addEventListener("click", (event) => {
  if (event.target === $("photo-dialog")) $("photo-dialog").close();
});

function commentsBlock() {
  const block = make("section", "side-block");
  block.append(make("h2", "", "Comments"));
  if (!current.comments.length) block.append(make("p", "muted", "No comments yet. Tweaks and ideas go here."));
  const list = make("ul", "log");
  for (const comment of current.comments) {
    const line = make("li");
    line.append(make("strong", "", `${nameOf(comment.author)} · ${formatDay(comment.createdAt.slice(0, 10))}`));
    line.append(make("p", "", comment.body));
    if (comment.author === me.person) {
      line.append(
        button("Edit", "text-button", () => editComment(comment)),
        button("Delete", "text-button text-button-danger", () => deleteComment(comment))
      );
    }
    list.append(line);
  }
  block.append(list);
  if (canWrite()) {
    const form = make("form", "stack-form");
    const body = make("textarea");
    body.rows = 3;
    body.maxLength = 2000;
    body.required = true;
    body.placeholder = "A tweak, a tip, what to try next time";
    body.setAttribute("aria-label", "Comment");
    const submit = make("button", "button", "Add the comment");
    submit.type = "submit";
    form.append(body, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        setCurrent((await request(`/api/recipes/${encodeURIComponent(current.id)}/comments`, { method: "POST", body: { body: body.value } })).recipe);
      } catch (error) {
        pageError(error);
      }
    });
    block.append(form);
  }
  return block;
}

function renderRecipe() {
  const page = $("recipe");
  const top = make("div", "recipe-top");
  const drink = current.course === "drink";
  const home = modeOf(current);
  top.append(button(`← All ${MODES[home].many}`, "text-button", () => go(MODES[home].path)));
  page.replaceChildren(top);

  const hero = make("header", "recipe-hero");
  if (current.photo) {
    const image = make("img", "recipe-photo");
    image.src = current.photo;
    image.alt = "";
    hero.append(image);
  }
  const heading = make("div", "recipe-heading");
  heading.append(make("p", "eyebrow", drink ? DRINK_LABELS[current.drinkType] ?? "Drink" : COURSE_LABELS[current.course]));
  heading.append(make("h1", "", current.title));
  if (current.summary) heading.append(make("p", "recipe-summary", current.summary));
  const facts = make("dl", "facts");
  const fact = (label, value) => {
    if (!value) return;
    const item = make("div");
    item.append(make("dt", "", label), make("dd", "", value));
    facts.append(item);
  };
  if (drink) {
    fact("Alcohol", current.alcoholic ? "Yes" : "None");
    fact("Glass", current.glass);
    fact("Garnish", current.garnish);
  } else {
    fact("Level", DIFFICULTY_HINTS[current.difficulty]);
  }
  fact("Preparation", duration(current.prepMinutes));
  fact("Cooking", duration(current.cookMinutes));
  fact("Total", duration(current.totalMinutes));
  heading.append(facts);
  const chips = make("p", "chips");
  const linkChip = (label, kind, target, patch) => {
    const chip = make("button", `chip chip-link chip-${kind}`, label);
    chip.type = "button";
    chip.title = `Show every ${MODES[target].one} like this`;
    chip.addEventListener("click", () => browseWith(target, patch));
    chips.append(chip);
  };
  if (drink) linkChip(DRINK_LABELS[current.drinkType] ?? "Drink", "course", "drinks", { type: current.drinkType });
  else linkChip(COURSE_LABELS[current.course], "course", modeOf(current) === "recipes" ? "recipes" : modeOf(current),
    modeOf(current) === "recipes" ? { course: current.course } : {});
  for (const cuisine of current.cuisines) linkChip(tagLabel(cuisine), "cuisine", modeOf(current), { cuisine });
  if (current.spirit) linkChip(spiritLabel(current.spirit), "spirit", "drinks", { spirit: current.spirit });
  for (const tag of [...current.techniques, ...current.diets]) chips.append(make("span", "chip", tagLabel(tag)));
  heading.append(chips);
  heading.append(ratingRow(), actionsRow());
  hero.append(heading);
  page.append(hero);

  const columns = make("div", "recipe-columns");
  const main = make("div", "recipe-main");
  main.append(ingredientsBlock(), stepsBlock());
  if (current.notes) {
    const notes = make("section", "notes");
    notes.append(make("h2", "", "Notes"), make("p", "", current.notes));
    main.append(notes);
  }
  if (current.pairing) {
    const pairing = make("section", "notes");
    pairing.append(make("h2", "", "To drink with it"), make("p", "", current.pairing));
    main.append(pairing);
  } else if (current.pairingHint) {
    const pairing = make("section", "notes pairing-hint");
    const head = make("div", "section-head");
    const guide = make("a", "text-button", "The guide");
    guide.href = "#/pairings";
    head.append(make("h2", "", "To drink with it"), guide);
    const list = make("dl", "pairing-list");
    for (const [label, value] of [["Wine", current.pairingHint.wine], ["Without alcohol", current.pairingHint.alt]]) {
      const item = make("div");
      item.append(make("dt", "", label), make("dd", "", value));
      list.append(item);
    }
    pairing.append(head, list, make("p", "muted small", current.pairingHint.why));
    main.append(pairing);
  }
  const footer = make("p", "muted small");
  if (current.source.url) {
    const link = make("a", "", current.source.name || new URL(current.source.url).hostname.replace(/^www\./, ""));
    link.href = current.source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    footer.append("Adapted from ", link, ". ");
  } else if (current.source.name) {
    footer.append(`From ${current.source.name}. `);
  }
  if (current.editedAt) footer.append(`Changed here by ${nameOf(current.editedBy)} on ${formatDay(current.editedAt.slice(0, 10))}.`);
  else if (current.origin === "app" && current.createdBy) footer.append(`Written here by ${nameOf(current.createdBy)}.`);
  if (footer.childNodes.length) main.append(footer);
  const side = make("aside", "recipe-side");
  side.append(photosBlock(), cookedBlock(), commentsBlock());
  columns.append(main, side);
  page.append(columns);
}

function setServings(servings) {
  if (servings < 1 || servings > 200) return;
  scale = servings / current.servings;
  renderRecipe();
}

async function rate(value) {
  try {
    const { ratings } = await request(`/api/recipes/${encodeURIComponent(current.id)}/rating`, { method: "PUT", body: { stars: value } });
    setCurrent({ ...current, ratings });
  } catch (error) {
    pageError(error);
  }
}

async function toggleFavorite() {
  try {
    const { favorite } = await request(`/api/recipes/${encodeURIComponent(current.id)}/favorite`, { method: "PUT", body: { favorite: !current.favorite } });
    setCurrent({ ...current, favorite });
  } catch (error) {
    pageError(error);
  }
}

async function removeCooked(entry) {
  if (!window.confirm(`Remove "made on ${formatDay(entry.day)}"?`)) return;
  try {
    setCurrent((await request(`/api/cooked/${encodeURIComponent(entry.id)}`, { method: "DELETE" })).recipe);
  } catch (error) {
    pageError(error);
  }
}

async function editComment(comment) {
  const body = window.prompt("Change your comment", comment.body);
  if (body === null || body.trim() === comment.body) return;
  try {
    setCurrent((await request(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "PUT", body: { body } })).recipe);
  } catch (error) {
    pageError(error);
  }
}

async function deleteComment(comment) {
  if (!window.confirm("Delete your comment?")) return;
  try {
    setCurrent((await request(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "DELETE" })).recipe);
  } catch (error) {
    pageError(error);
  }
}

async function resetRecipe() {
  if (!window.confirm("Go back to the collection's version? Your changes to the recipe itself are lost; ratings, comments and lists stay.")) return;
  try {
    current = (await request(`/api/recipes/${encodeURIComponent(current.id)}/reset`, { method: "POST" })).recipe;
    await loadRecipes();
    renderRecipe();
  } catch (error) {
    pageError(error);
  }
}

async function deleteRecipe() {
  if (!window.confirm(`Delete "${current.title}" with its ratings and comments? This cannot be undone.`)) return;
  try {
    await request(`/api/recipes/${encodeURIComponent(current.id)}`, { method: "DELETE" });
    recipes = recipes.filter((recipe) => recipe.id !== current.id);
    current = null;
    go("/");
  } catch (error) {
    pageError(error);
  }
}

// ---------------------------------------------------------------- cooking mode

let cookIndex = 0;
let wakeLock = null;
const flatSteps = () => current.steps.flatMap((group) => group.items.map((text) => ({ group: group.group, text })));

async function keepAwake() {
  try {
    wakeLock = await navigator.wakeLock?.request("screen");
  } catch {
    wakeLock = null; // not allowed (battery saver): the screen may still turn off
  }
}

function openCook() {
  cookIndex = 0;
  $("cook-title").textContent = current.title;
  const list = make("ul", "ingredient-list");
  for (const group of current.ingredients) {
    if (group.group) list.append(make("li", "group-title", group.group));
    for (const item of group.items) list.append(make("li", "", ingredientText(item, scale) + (item.note ? `, ${item.note}` : "")));
  }
  $("cook-ingredients").replaceChildren(list);
  $("cook-ingredients").hidden = true;
  $("cook").hidden = false;
  document.body.classList.add("cooking");
  keepAwake();
  renderCook();
}

function renderCook() {
  const steps = flatSteps();
  const step = steps[cookIndex];
  $("cook-group").textContent = step.group;
  $("cook-step").textContent = step.text;
  $("cook-count").textContent = `Step ${cookIndex + 1} of ${steps.length}`;
  $("cook-prev").disabled = cookIndex === 0;
  $("cook-next").textContent = cookIndex === steps.length - 1 ? "Done" : "Next →";
}

function closeCook() {
  if ($("cook").hidden) return;
  $("cook").hidden = true;
  document.body.classList.remove("cooking");
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

$("cook-prev").addEventListener("click", () => {
  cookIndex = Math.max(0, cookIndex - 1);
  renderCook();
});
$("cook-next").addEventListener("click", () => {
  if (cookIndex === flatSteps().length - 1) return go(`/r/${encodeURIComponent(current.id)}`);
  cookIndex += 1;
  renderCook();
});
$("cook-close").addEventListener("click", () => go(`/r/${encodeURIComponent(current.id)}`));
$("cook-ingredients-toggle").addEventListener("click", () => { $("cook-ingredients").hidden = !$("cook-ingredients").hidden; });
document.addEventListener("keydown", (event) => {
  if ($("cook").hidden) return;
  if (event.key === "ArrowRight") $("cook-next").click();
  if (event.key === "ArrowLeft") $("cook-prev").click();
  if (event.key === "Escape") $("cook-close").click();
});
// The wake lock ends when the tab is hidden: take it again on return.
document.addEventListener("visibilitychange", () => {
  if (!$("cook").hidden && document.visibilityState === "visible") keepAwake();
});

// ---------------------------------------------------------------- lists

let listsFor = null; // the recipe the lists dialog adds to, or null to manage them

function renderLists() {
  $("lists-heading").textContent = listsFor ? `Lists for ${listsFor.title}` : "My lists";
  $("lists-note").textContent = listsFor ? "Tick the lists this recipe belongs to. Only you see your lists." : "Only you see your lists and favorites.";
  $("list-choices").replaceChildren(...(lists.length ? lists.map((list) => {
    const row = make("div", "list-choice");
    if (listsFor) {
      const label = make("label");
      const box = make("input");
      box.type = "checkbox";
      box.checked = listsFor.lists.includes(list.id);
      box.addEventListener("change", () => toggleList(list, box.checked));
      label.append(box, make("span", "", list.name));
      row.append(label);
    } else {
      row.append(make("span", "", `${list.name} (${list.count})`),
        button("Rename", "text-button", () => renameList(list)),
        button("Delete", "text-button text-button-danger", () => deleteList(list)));
    }
    return row;
  }) : [make("p", "muted", "No lists yet.")]));
}

function openLists(recipe) {
  listsFor = recipe;
  showMessage($("lists-error"), "");
  renderLists();
  $("lists-dialog").showModal();
}

async function toggleList(list, add) {
  try {
    ({ lists } = await request(`/api/lists/${encodeURIComponent(list.id)}/recipes/${encodeURIComponent(listsFor.id)}`, { method: add ? "PUT" : "DELETE" }));
    const next = add ? [...listsFor.lists, list.id] : listsFor.lists.filter((id) => id !== list.id);
    listsFor = { ...listsFor, lists: next };
    if (current?.id === listsFor.id) setCurrent({ ...current, lists: next });
    renderLists();
  } catch (error) {
    showMessage($("lists-error"), error.message);
  }
}

async function renameList(list) {
  const name = window.prompt("New name", list.name);
  if (!name || name === list.name) return;
  try {
    ({ lists } = await request(`/api/lists/${encodeURIComponent(list.id)}`, { method: "PUT", body: { name } }));
    renderLists();
  } catch (error) {
    showMessage($("lists-error"), error.message);
  }
}

async function deleteList(list) {
  if (!window.confirm(`Delete the list "${list.name}"? Its recipes stay in the collection.`)) return;
  try {
    ({ lists } = await request(`/api/lists/${encodeURIComponent(list.id)}`, { method: "DELETE" }));
    recipes = recipes.map((recipe) => ({ ...recipe, lists: recipe.lists.filter((id) => id !== list.id) }));
    if (filters.show === `list:${list.id}`) filters.show = "all";
    renderLists();
  } catch (error) {
    showMessage($("lists-error"), error.message);
  }
}

$("new-list-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("new-list").value.trim();
  if (!name) return;
  try {
    ({ lists } = await request("/api/lists", { method: "POST", body: { name } }));
    $("new-list").value = "";
    showMessage($("lists-error"), "");
    if (listsFor) {
      const created = lists.find((list) => list.name === name);
      if (created) await toggleList(created, true);
    }
    renderLists();
  } catch (error) {
    showMessage($("lists-error"), error.message);
  }
});
$("manage-lists").addEventListener("click", () => openLists(null));
$("lists-close").addEventListener("click", () => $("lists-dialog").close());
$("lists-dialog").addEventListener("close", async () => {
  if (!$("browse").hidden) renderBrowse();
  if (!$("recipe").hidden) renderRecipe();
});

// ---------------------------------------------------------------- the editor

let editing = null;

// "# Filling" lines start a group; for steps, an empty line separates two steps.
function toGroups(textValue, splitter) {
  const groups = [{ group: "", items: [] }];
  for (const chunk of splitter(textValue)) {
    const heading = chunk.match(/^#\s*(.+)$/);
    if (heading) groups.push({ group: heading[1].trim(), items: [] });
    else groups.at(-1).items.push(chunk);
  }
  return groups.filter((group) => group.items.length);
}

const ingredientLines = (value) => value.split("\n").map((line) => line.trim()).filter(Boolean);
const stepChunks = (value) => value.split(/\n\s*\n/).flatMap((chunk) => {
  const lines = chunk.trim().split("\n");
  // A heading on its own line before the step's text.
  return /^#/.test(lines[0]) && lines.length > 1 ? [lines[0], lines.slice(1).join("\n")] : [chunk.trim()];
}).filter(Boolean);

function fromGroups(groups, line, joiner) {
  return groups.map((group) => [group.group ? `# ${group.group}` : "", ...group.items.map(line)].filter(Boolean).join(joiner)).join(joiner + (joiner === "\n" ? "" : ""));
}

function lineOf(item) {
  const amount = item.qty === null ? "" : item.qtyMax ? `${item.qty}-${item.qtyMax}` : `${item.qty}`;
  return [amount, item.unit, item.item].filter(Boolean).join(" ") + (item.note ? `, ${item.note}` : "");
}

function openEditor(recipe) {
  editing = recipe;
  $("editor-heading").textContent = recipe ? `Change "${recipe.title}"` : "New recipe";
  fillSelect($("f-course"), Object.entries(COURSE_LABELS), recipe?.course ?? "main");
  fillSelect($("f-difficulty"), Object.entries(DIFFICULTY_HINTS), recipe?.difficulty ?? "intermediate");
  fillSelect($("f-drink-type"), Object.entries(DRINK_LABELS), recipe?.drinkType || "cocktail");
  $("f-alcoholic").value = recipe?.course === "drink" ? (recipe.alcoholic ? "yes" : "no") : "";
  $("f-glass").value = recipe?.glass ?? "";
  $("f-garnish").value = recipe?.garnish ?? "";
  toggleDrinkFields();
  $("f-title").value = recipe?.title ?? "";
  $("f-summary").value = recipe?.summary ?? "";
  $("f-servings").value = recipe?.servings ?? "";
  $("f-prep").value = recipe?.prepMinutes ?? "";
  $("f-cook").value = recipe?.cookMinutes ?? "";
  $("f-total").value = recipe?.totalMinutes ?? "";
  $("f-cuisines").value = recipe?.cuisines.join(", ") ?? "";
  $("f-techniques").value = recipe?.techniques.join(", ") ?? "";
  $("f-diets").value = recipe?.diets.join(", ") ?? "";
  $("f-ingredients").value = recipe ? fromGroups(recipe.ingredients, lineOf, "\n") : "";
  $("f-steps").value = recipe ? recipe.steps.map((group) => [group.group ? `# ${group.group}` : "", ...group.items].filter(Boolean).join("\n\n")).join("\n\n") : "";
  $("f-notes").value = recipe?.notes ?? "";
  $("f-pairing").value = recipe?.pairing ?? "";
  $("f-source-name").value = recipe?.source.name ?? "";
  $("f-source-url").value = recipe?.source.url ?? "";
  showMessage($("editor-error"), recipe?.origin === "repo"
    ? "This recipe comes from the collection: once changed here, updates from the collection no longer replace it (\"Undo our changes\" brings them back)."
    : "");
  $("editor-error").classList.toggle("form-note", recipe?.origin === "repo");
  $("f-title").focus();
}

const numberOrNull = (id) => $(id).value === "" ? null : Number($(id).value);
const listOf = (id) => $(id).value.split(",").map((value) => value.trim()).filter(Boolean);

$("recipe-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = {
    title: $("f-title").value,
    summary: $("f-summary").value,
    course: $("f-course").value,
    difficulty: $("f-difficulty").value,
    servings: numberOrNull("f-servings"),
    time: { prep: numberOrNull("f-prep"), cook: numberOrNull("f-cook"), total: numberOrNull("f-total") },
    cuisines: listOf("f-cuisines"),
    techniques: listOf("f-techniques"),
    diets: listOf("f-diets"),
    ingredients: toGroups($("f-ingredients").value, ingredientLines),
    steps: toGroups($("f-steps").value, stepChunks),
    notes: $("f-notes").value,
    pairing: $("f-pairing").value,
    source: { name: $("f-source-name").value, url: $("f-source-url").value }
  };
  if (body.course === "drink") {
    body.drink = {
      type: $("f-drink-type").value,
      alcoholic: $("f-alcoholic").value === "" ? null : $("f-alcoholic").value === "yes",
      glass: $("f-glass").value,
      garnish: $("f-garnish").value
    };
  }
  try {
    const { recipe } = editing
      ? await request(`/api/recipes/${encodeURIComponent(editing.id)}`, { method: "PUT", body })
      : await request("/api/recipes", { method: "POST", body });
    current = recipe;
    await loadRecipes();
    go(`/r/${encodeURIComponent(recipe.id)}`);
  } catch (error) {
    $("editor-error").classList.remove("form-note");
    showMessage($("editor-error"), error.message);
  }
});
function toggleDrinkFields() {
  $("drink-fields").hidden = $("f-course").value !== "drink";
}
$("f-course").addEventListener("change", toggleDrinkFields);

$("editor-cancel").addEventListener("click", () => go(editing ? `/r/${encodeURIComponent(editing.id)}` : "/"));

// ---------------------------------------------------------------- today

async function loadToday() {
  try {
    if (!todayData || todayData.day !== today()) todayData = await request("/api/today");
  } catch {
    todayData = null;
  }
  renderToday();
}

function smallCard(id, eyebrow) {
  const recipe = recipes.find((entry) => entry.id === id);
  if (!recipe) return null;
  const link = card(recipe);
  link.classList.add("card-today");
  link.querySelector(".card-body").prepend(make("p", "eyebrow", eyebrow));
  return link;
}

function renderToday() {
  const band = $("today");
  if (!todayData?.recipe || mode !== "recipes" || $("browse").hidden) {
    band.hidden = true;
    return;
  }
  const items = [smallCard(todayData.recipe, "Recipe of the day"), smallCard(todayData.drink, "Drink of the day")].filter(Boolean);
  const ingredient = make("article", "ingredient-day");
  ingredient.append(make("p", "eyebrow", "Ingredient of the day"), make("h3", "", todayData.ingredient.name),
    make("p", "", todayData.ingredient.about), make("p", "muted small", `Tip: ${todayData.ingredient.tip}`));
  const using = todayData.ingredient.recipes.map((id) => recipes.find((entry) => entry.id === id)).filter(Boolean);
  if (using.length) {
    const line = make("p", "ingredient-uses");
    line.append("In ");
    using.slice(0, 4).forEach((recipe, index) => {
      const link = make("a", "", recipe.title);
      link.href = `#/r/${encodeURIComponent(recipe.id)}`;
      line.append(index ? ", " : "", link);
    });
    if (using.length > 4) line.append(` and ${using.length - 4} more`);
    line.append(".");
    ingredient.append(line);
  }
  band.replaceChildren(...items, ingredient);
  band.hidden = false;
}

// ---------------------------------------------------------------- suggestions

async function renderSuggestions() {
  if (!suggestFor) suggestFor = me.person ?? "both";
  fillSelect($("suggest-for"), [["user1", nameOf("user1")], ["user2", nameOf("user2")], ["both", "Both of us"]], suggestFor);
  $("survey-link").hidden = !canWrite();
  const box = $("suggestions");
  box.replaceChildren(make("p", "muted", "Finding ideas…"));
  try {
    const [{ sections }, survey] = await Promise.all([
      request(`/api/suggestions?for=${suggestFor}`),
      canWrite() ? request("/api/survey") : Promise.resolve(null)
    ]);
    const nudge = $("survey-nudge");
    nudge.hidden = !(survey && !survey.surveys[me.person]);
    if (!nudge.hidden) {
      const link = make("a", "", "Answer a few questions");
      link.href = "#/survey";
      nudge.replaceChildren(link, " about what you like and want to learn: the suggestions get much better.");
    }
    if (!sections.length) {
      box.replaceChildren(make("p", "empty", "No suggestions yet: they come with the recipes and your ratings."));
      return;
    }
    box.replaceChildren(...sections.map((section) => {
      const block = make("section", "suggestion-section");
      block.append(make("h2", "", section.title), make("p", "muted", section.note));
      const cards = make("div", "cards");
      for (const item of section.items) {
        const recipe = recipes.find((entry) => entry.id === item.id);
        if (!recipe) continue;
        const node = card(recipe);
        if (item.reasons.length) {
          const reasons = make("ul", "reasons");
          for (const reason of item.reasons) reasons.append(make("li", "", reason));
          node.querySelector(".card-body").append(reasons);
        }
        cards.append(node);
      }
      block.append(cards);
      return block;
    }));
  } catch (error) {
    box.replaceChildren();
    pageError(error);
  }
}

$("suggest-for").addEventListener("change", () => {
  suggestFor = $("suggest-for").value;
  renderSuggestions();
});

// ---------------------------------------------------------------- the survey

const FEELING_LABELS = [["", "–"], ["love", "Love"], ["curious", "To discover"], ["no", "Not for me"]];

function checkboxes(container, values, labels, checked) {
  container.replaceChildren(...values.map((value) => {
    const label = make("label", "check");
    const box = make("input");
    box.type = "checkbox";
    box.value = value;
    box.checked = checked.includes(value);
    label.append(box, make("span", "", labels(value)));
    return label;
  }));
}

const checkedIn = (id) => [...$(id).querySelectorAll("input:checked")].map((box) => box.value);

function cuisineRow(cuisine, feeling) {
  const row = make("label", "cuisine-row");
  row.append(make("span", "", tagLabel(cuisine)));
  const select = make("select");
  select.dataset.cuisine = cuisine;
  for (const [value, label] of FEELING_LABELS) select.append(option(value, label, value === (feeling ?? "")));
  select.className = feeling ? `feeling-${feeling}` : "";
  select.addEventListener("change", () => { select.className = select.value ? `feeling-${select.value}` : ""; });
  row.append(select);
  return row;
}

function describeSurvey(answers) {
  const list = make("dl", "survey-summary");
  const entry = (label, value) => {
    if (!value) return;
    const item = make("div");
    item.append(make("dt", "", label), make("dd", "", value));
    list.append(item);
  };
  const by = (feeling) => Object.entries(answers.cuisines).filter(([, value]) => value === feeling).map(([cuisine]) => tagLabel(cuisine)).join(", ");
  entry("Loves", by("love"));
  entry("To discover", by("curious"));
  entry("Not for them", by("no"));
  entry("More of", answers.courses.map((course) => COURSE_LABELS[course]).join(", "));
  entry("To learn", answers.techniques.map(tagLabel).join(", "));
  entry("In the kitchen", { comfort: "Keep it easy", balanced: "A bit of everything", challenge: "Challenge me" }[answers.challenge]);
  entry("Weeknight", answers.weeknightMinutes ? duration(answers.weeknightMinutes) : "");
  entry("Spice", answers.spice ? tagLabel(answers.spice) : "");
  entry("Avoids", answers.avoid.join(", "));
  entry("Drinks", [{ yes: "Alcohol: yes", sometimes: "Alcohol: sometimes", no: "No alcohol" }[answers.drinks.alcohol],
    ...answers.drinks.types.map((type) => DRINK_LABELS[type])].join(", "));
  entry("Dreams of", answers.wishes);
  return list;
}

async function openSurvey() {
  showMessage($("survey-error"), "");
  try {
    const data = await request("/api/survey");
    const mine = data.surveys[me.person];
    const answers = mine ?? { cuisines: {}, courses: [], techniques: [], challenge: "balanced", weeknightMinutes: null, diets: [], avoid: [], spice: null, drinks: { alcohol: "sometimes", types: [] }, wishes: "" };
    const known = [...new Set([...data.options.cuisines, ...recipes.flatMap((recipe) => recipe.cuisines), ...Object.keys(answers.cuisines)])].sort();
    $("s-cuisines").replaceChildren(...known.map((cuisine) => cuisineRow(cuisine, answers.cuisines[cuisine])));
    checkboxes($("s-courses"), data.options.courses.filter((course) => course !== "drink"), (course) => COURSE_LABELS[course], answers.courses);
    const techniques = [...new Set([...data.options.techniques, ...answers.techniques])];
    checkboxes($("s-techniques"), techniques, tagLabel, answers.techniques);
    checkboxes($("s-diets"), data.options.diets, tagLabel, answers.diets);
    checkboxes($("s-drinks"), data.options.drinkTypes.filter((type) => type !== "other"), (type) => DRINK_LABELS[type], answers.drinks.types);
    $("s-challenge").value = answers.challenge;
    $("s-time").value = answers.weeknightMinutes ?? "";
    $("s-spice").value = answers.spice ?? "";
    $("s-avoid").value = answers.avoid.join(", ");
    $("s-alcohol").value = answers.drinks.alcohol;
    $("s-wishes").value = answers.wishes;
    $("s-new-cuisine").value = "";
    const other = me.person === "user1" ? "user2" : "user1";
    const box = $("other-survey");
    box.hidden = !data.surveys[other];
    if (data.surveys[other]) box.replaceChildren(make("h2", "", `${nameOf(other)}'s tastes`), describeSurvey(data.surveys[other]));
  } catch (error) {
    pageError(error);
  }
}

$("s-new-cuisine").addEventListener("change", () => {
  const cuisine = $("s-new-cuisine").value.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(cuisine)) return;
  if (!$("s-cuisines").querySelector(`select[data-cuisine="${cuisine}"]`)) $("s-cuisines").append(cuisineRow(cuisine, "curious"));
  $("s-new-cuisine").value = "";
});

$("survey-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const cuisines = {};
  for (const select of $("s-cuisines").querySelectorAll("select")) if (select.value) cuisines[select.dataset.cuisine] = select.value;
  const body = {
    cuisines,
    courses: checkedIn("s-courses"),
    techniques: checkedIn("s-techniques"),
    challenge: $("s-challenge").value,
    weeknightMinutes: $("s-time").value ? Number($("s-time").value) : null,
    diets: checkedIn("s-diets"),
    avoid: $("s-avoid").value.split(",").map((value) => value.trim()).filter(Boolean),
    spice: $("s-spice").value || null,
    drinks: { alcohol: $("s-alcohol").value, types: checkedIn("s-drinks") },
    wishes: $("s-wishes").value
  };
  try {
    await request("/api/survey", { method: "PUT", body });
    todayData = null;
    go("/for-you");
  } catch (error) {
    showMessage($("survey-error"), error.message);
  }
});

// ---------------------------------------------------------------- names

$("edit-name").addEventListener("click", () => askName(false));

// First visit: the name is still "User 1" or "User 2", so ask for one.
function askName(first) {
  $("names-note").hidden = !first;
  $("name").value = first ? "" : nameOf(me.person);
  showMessage($("name-error"), "");
  $("names").showModal();
  $("name").select();
}
$("names-cancel").addEventListener("click", () => $("names").close());
$("names-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    ({ people } = await request(`/api/people/${me.person}`, { method: "PUT", body: { name: $("name").value } }));
    $("names").close();
    drawName();
    if (!$("recipe").hidden) renderRecipe();
  } catch (error) {
    showMessage($("name-error"), error.message);
  }
});

function drawName() {
  $("edit-name").hidden = !me.person;
  if (me.person) $("edit-name").textContent = `${nameOf(me.person)} ✎`;
}

async function start() {
  try {
    const data = await request("/api/me");
    me = data.user;
    people = data.people;
    await loadRecipes();
  } catch (error) {
    pageError(error);
    return;
  }
  drawName();
  if (me.person && /^User [12]$/.test(nameOf(me.person))) askName(true);
  if (!me.person) pageError("Your certificate is not linked to one of the two people: you can look, but not rate, comment or change anything.");
  await route();
}

start();

// ---------------------------------------------------------------- fridge

async function loadFridge() {
  try {
    if (!recipes.length) await loadRecipes();
    fridgeData = await request(`/api/fridge${$("fridge-drinks").checked ? "?drinks=1" : ""}`);
    renderFridge();
  } catch (error) {
    pageError(error);
  }
}

function soonText(useBy) {
  const days = Math.round((Date.parse(useBy) - Date.parse(today())) / 86_400_000);
  return days < 0 ? "past its date" : days === 0 ? "use today" : days === 1 ? "use tomorrow" : `use within ${days} days`;
}

function fridgeChip(item, kind) {
  const chip = make("span", `chip fridge-chip${item.useBy && Date.parse(item.useBy) - Date.parse(today()) <= 3 * 86_400_000 ? " fridge-soon" : ""}`);
  chip.append(item.name);
  if (item.useBy) chip.append(make("small", "", ` · ${soonText(item.useBy)}`));
  chip.title = kind === "fridge" ? `Added by ${nameOf(item.addedBy)}` : "Always in the cupboard";
  if (canWrite()) {
    const remove = button("×", "chip-remove", async () => {
      try {
        await request(`/api/fridge/${encodeURIComponent(item.id)}`, { method: "DELETE" });
        await loadFridge();
      } catch (error) {
        pageError(error);
      }
    }, { "aria-label": `Remove ${item.name}` });
    chip.append(remove);
  }
  return chip;
}

function renderFridge() {
  const data = fridgeData;
  $("fridge-known").replaceChildren(...data.known.map((name) => option(name, "")));
  $("fridge-items").replaceChildren(...(data.fridge.length ? data.fridge.map((item) => fridgeChip(item, "fridge"))
    : [make("span", "hint", "Nothing yet: add what you have.")]));
  $("cupboard-items").replaceChildren(...data.cupboard.map((item) => fridgeChip(item, "cupboard")));
  for (const id of ["fridge-form", "cupboard-form"]) $(id).hidden = !canWrite();
  $("fridge-clear").hidden = !canWrite() || !data.fridge.length;

  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const results = $("fridge-results");
  results.replaceChildren();
  if (!data.fridge.length) return;
  const groups = [
    ["Ready to cook", "Everything is in the fridge or the cupboard.", 0],
    ["Missing one ingredient", "One thing to buy or borrow.", 1],
    ["Missing two", "", 2]
  ];
  let any = false;
  for (const [title, note, count] of groups) {
    const found = data.matches.filter((match) => match.missing.length === count && byId.has(match.id)).slice(0, count ? 24 : 60);
    if (!found.length) continue;
    any = true;
    const section = make("section", "suggest-section");
    section.append(make("h2", "", `${title} (${found.length})`));
    if (note) section.append(make("p", "hint", note));
    const cards = make("div", "cards");
    for (const match of found) {
      const node = card(byId.get(match.id));
      const body = node.querySelector(".card-body");
      body.append(make("p", "fridge-uses", `Uses ${match.uses.join(", ")}`));
      if (match.soon.length) body.append(make("p", "fridge-soon-note", `Saves ${match.soon.join(", ")}`));
      if (match.missing.length) body.append(make("p", "fridge-missing", `Missing: ${match.missing.join(", ")}`));
      cards.append(node);
    }
    section.append(cards);
    results.append(section);
  }
  if (!any) results.append(make("p", "empty", "No recipe uses these yet. Add a few more things, or check the cupboard list."));
}

async function addFridgeItem(kind, nameInput, useByInput) {
  const name = nameInput.value.trim();
  if (!name) return;
  try {
    await request("/api/fridge", { method: "POST", body: { kind, name, useBy: useByInput?.value || null } });
    nameInput.value = "";
    if (useByInput) useByInput.value = "";
    await loadFridge();
    nameInput.focus();
  } catch (error) {
    pageError(error);
  }
}

$("fridge-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addFridgeItem("fridge", $("fridge-name"), $("fridge-use-by"));
});
$("cupboard-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addFridgeItem("cupboard", $("cupboard-name"), null);
});
$("fridge-drinks").addEventListener("change", loadFridge);
$("fridge-clear").addEventListener("click", async () => {
  if (!confirm("Remove everything from the fridge list? The cupboard stays.")) return;
  try {
    await request("/api/fridge", { method: "DELETE" });
    await loadFridge();
  } catch (error) {
    pageError(error);
  }
});

// ---------------------------------------------------------------- ingredients to discover

async function renderIngredients() {
  try {
    if (!recipes.length) await loadRecipes();
    if (!ingredientData) {
      ingredientData = await request("/api/ingredients");
      fillSelect($("ingredient-kind"), [["", "All kinds"], ...ingredientData.kinds.map((kind) => [kind.id, kind.label])], "");
    }
  } catch (error) {
    return pageError(error);
  }
  const words = $("ingredient-search").value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const kind = $("ingredient-kind").value;
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const list = $("ingredient-list");
  list.replaceChildren();
  for (const group of ingredientData.kinds) {
    if (kind && group.id !== kind) continue;
    const entries = ingredientData.ingredients
      .filter((entry) => entry.kind === group.id)
      .filter((entry) => !words || `${entry.name} ${entry.about}`.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(words))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!entries.length) continue;
    const section = make("section", "ingredient-group");
    section.append(make("h2", "", group.label));
    const grid = make("div", "ingredient-grid");
    if (ANIMALS[group.id]) {
      // The whole animal: a click on a part goes to its cut below.
      const chart = make("figure", "cut-chart");
      const caption = make("figcaption", "hint", "Choose a part to see the cut.");
      chart.append(cutDrawing(group.id, {
        label: `${ANIMALS[group.id].label}: where each cut comes from`,
        onPick: (cut) => {
          const card = [...grid.children].find((node) => node.dataset.cut === cut);
          if (!card) return;
          card.scrollIntoView({ behavior: "smooth", block: "center" });
          card.classList.remove("flash");
          void card.offsetWidth;
          card.classList.add("flash");
        }
      }), caption);
      section.append(chart);
    }
    for (const entry of entries) {
      const item = make("article", "ingredient-card");
      item.append(make("h3", "", entry.name));
      if (entry.cut && ANIMALS[entry.kind]) {
        item.dataset.cut = entry.cut;
        item.append(cutDrawing(entry.kind, { lit: entry.cut }));
      }
      item.append(make("p", "", entry.about), make("p", "hint", `Tip: ${entry.tip}`));
      const used = entry.recipes.filter((id) => byId.has(id));
      if (used.length) {
        const links = make("p", "ingredient-recipes");
        links.append(`${used.length} recipe${used.length === 1 ? "" : "s"}: `);
        used.slice(0, 3).forEach((id, index) => {
          if (index) links.append(", ");
          const link = make("a", "", byId.get(id).title);
          link.href = `#/r/${encodeURIComponent(id)}`;
          links.append(link);
        });
        if (used.length > 3) {
          links.append(" ");
          links.append(button("see all", "text-button", () => browseWith("recipes", { search: entry.term })));
        }
        item.append(links);
      } else {
        item.append(make("p", "hint", "No recipe uses it yet: one to add."));
      }
      grid.append(item);
    }
    section.append(grid);
    list.append(section);
  }
  if (!list.children.length) list.append(make("p", "empty", "No ingredient matches."));
}

$("ingredient-search").addEventListener("input", renderIngredients);
$("ingredient-kind").addEventListener("change", renderIngredients);

// ---------------------------------------------------------------- wine

let wineData = null;           // GET /api/wines
let wineFor = null;            // whose picks: user1, user2 or both
let wineEditing = null;        // the wine of the tasting-note dialog
const wineFilters = { search: "", style: "", country: "", price: "", show: "all" };
const plainText = (value) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

async function loadWines() {
  if (!wineFor) wineFor = me.person ?? "both";
  try {
    if (!recipes.length) await loadRecipes();
    wineData = await request(`/api/wines?for=${wineFor}`);
  } catch (error) {
    return pageError(error);
  }
  fillSelect($("wine-for"), [["user1", nameOf("user1")], ["user2", nameOf("user2")], ["both", "Both of us"]], wineFor);
  const styles = wineData.styles.map((style) => [style.id, style.label]);
  fillSelect($("wine-style"), [["", "All styles"], ...styles], wineFilters.style);
  const countries = [...new Set(wineData.wines.map((item) => item.country).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  fillSelect($("wine-country"), [["", "All countries"], ...countries.map((country) => [country, country])], wineFilters.country);
  fillSelect($("wine-price"), [["", "Any price"], ...Object.entries(wineData.prices)], wineFilters.price);
  fillSelect($("wine-show"), [["all", "All"], ["untried", "Not tasted by me"], ["tried", "Tasted by me"], ["wish", "I want to try"],
    ["both-liked", "We both liked"], ["added", "Added by us"]], wineFilters.show);
  fillSelect($("wine-new-style"), styles, $("wine-new-style").value || "medium-red");
  fillSelect($("wine-new-price"), [["", "Don't know"], ...Object.entries(wineData.prices)], $("wine-new-price").value);
  $("wine-add").hidden = !canWrite();
  renderWinePicks();
  renderWines();
}

const priceText = (price) => "$".repeat(price);
const wineTitle = (item) => `${item.producer} ${item.name}`;

function wineStars(item) {
  const row = make("div", "wine-rating");
  if (canWrite()) {
    const mine = item.ratings[me.person]?.stars ?? null;
    const group = make("div", "rate");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", `Your rating of ${wineTitle(item)}`);
    for (let value = 1; value <= 5; value += 1) {
      group.append(button(mine !== null && value <= mine ? "★" : "☆", "star", () => saveWineRating(item, { stars: mine === value ? null : value }),
        { "aria-label": `${value} star${value === 1 ? "" : "s"}`, "aria-pressed": String(mine === value) }));
    }
    row.append(group);
  }
  for (const person of ["user1", "user2"]) {
    if (person === me.person) continue;
    const entry = item.ratings[person];
    const other = make("span", "other-rating", `${nameOf(person)}: `);
    other.append(entry?.stars ? stars(entry.stars) : make("span", "muted", "not tasted"));
    row.append(other);
  }
  return row;
}

function wineCard(item, reasons = null) {
  const node = make("article", `wine-card style-${item.style}`);
  node.append(make("p", "eyebrow", [item.region, item.country].filter(Boolean).join(" · ") || "Wine"));
  const title = make("h3");
  title.append(make("span", "wine-producer", item.producer), " ", make("span", "", item.name));
  node.append(title);
  const facts = [wineData.styles.find((style) => style.id === item.style)?.label, item.grapes.join(", "),
    item.price ? `${priceText(item.price)} (${wineData.prices[item.price]})` : ""].filter(Boolean);
  node.append(make("p", "wine-facts", facts.join(" · ")));
  if (reasons?.length) {
    const list = make("ul", "reasons");
    for (const reason of reasons) list.append(make("li", "", reason));
    node.append(list);
  }
  if (item.about) node.append(make("p", "", item.about));
  if (item.pairs) node.append(make("p", "hint", `With: ${item.pairs}`));
  node.append(wineStars(item));
  for (const person of ["user1", "user2"]) {
    const entry = item.ratings[person];
    if (!entry?.note && !entry?.day) continue;
    const note = make("p", "wine-note");
    note.append(make("strong", "", person === me.person ? "Your note" : `${nameOf(person)}'s note`),
      entry.day ? ` (${formatDay(entry.day)})` : "", entry.note ? `: ${entry.note}` : "");
    node.append(note);
  }
  const links = make("div", "wine-links");
  const saq = make("a", "", "Find it at the SAQ");
  saq.href = item.saq;
  saq.target = "_blank";
  saq.rel = "noopener noreferrer";
  links.append(saq);
  if (item.dish) links.append(button("Recipes to go with it", "text-button", () => browseWith("recipes", { search: item.dish })));
  if (canWrite()) {
    const wished = item.wish[me.person];
    links.append(button(wished ? "♥ Want to try" : "♡ Want to try", "text-button", () => toggleWish(item, !wished), { "aria-pressed": String(wished) }));
    links.append(button(item.ratings[me.person] ? "Edit my note" : "Tasting note", "text-button", () => openWineNote(item)));
    if (item.addedBy === me.person) links.append(button("Remove", "text-button text-button-danger", () => removeWine(item)));
  }
  const others = ["user1", "user2"].filter((person) => person !== me.person && item.wish[person]);
  if (others.length) node.append(make("p", "hint", `${others.map(nameOf).join(" and ")} wants to try it.`));
  node.append(links);
  return node;
}

function renderWinePicks() {
  const { items, noAlcohol } = wineData.recommendations;
  const byId = new Map(wineData.wines.map((item) => [item.id, item]));
  const rated = wineData.wines.some((item) => (wineFor === "both" ? ["user1", "user2"] : [wineFor]).some((person) => item.ratings[person]?.stars));
  $("wine-picks-note").textContent = noAlcohol
    ? "No picks: the survey says no alcohol."
    : rated ? "From the stars given: more of what was liked, less of what was not, and a style not tasted yet."
      : "A first tour, one wine per style. Rate what you taste and the picks follow your taste.";
  $("wine-picks").replaceChildren(...items.map((pick) => byId.get(pick.id)).filter(Boolean)
    .map((item) => wineCard(item, items.find((pick) => pick.id === item.id).reasons)));
}

function wineMatches(item) {
  const mine = me.person ? item.ratings[me.person] : null;
  if (wineFilters.style && item.style !== wineFilters.style) return false;
  if (wineFilters.country && item.country !== wineFilters.country) return false;
  if (wineFilters.price && String(item.price) !== wineFilters.price) return false;
  if (wineFilters.show === "untried" && mine?.stars) return false;
  if (wineFilters.show === "tried" && !mine?.stars) return false;
  if (wineFilters.show === "wish" && !(me.person && item.wish[me.person])) return false;
  if (wineFilters.show === "both-liked" && !(item.ratings.user1?.stars >= 4 && item.ratings.user2?.stars >= 4)) return false;
  if (wineFilters.show === "added" && !item.addedBy) return false;
  const words = plainText(wineFilters.search.trim());
  if (words && !plainText([item.producer, item.name, item.country, item.region, ...item.grapes, item.about, item.pairs].join(" ")).includes(words)) return false;
  return true;
}

function renderWines() {
  const list = $("wine-list");
  list.replaceChildren();
  for (const style of wineData.styles) {
    const items = wineData.wines.filter((item) => item.style === style.id && wineMatches(item))
      .sort((a, b) => a.price - b.price || wineTitle(a).localeCompare(wineTitle(b)));
    if (!items.length) continue;
    const section = make("section", "wine-group");
    section.append(make("h3", "", style.label), make("p", "muted", style.about));
    const grid = make("div", "wine-grid");
    grid.append(...items.map((item) => wineCard(item)));
    section.append(grid);
    list.append(section);
  }
  if (!list.children.length) list.append(make("p", "empty", "No wine matches."));
}

async function saveWineRating(item, patch) {
  const current = item.ratings[me.person] ?? { stars: null, note: "", day: null };
  const body = { stars: current.stars, note: current.note ?? "", day: current.day, ...patch };
  if (body.stars && !body.day && patch.stars) body.day = today();
  try {
    await request(`/api/wines/${encodeURIComponent(item.id)}/rating`, { method: "PUT", body });
    await loadWines();
  } catch (error) {
    pageError(error);
  }
}

async function toggleWish(item, wish) {
  try {
    await request(`/api/wines/${encodeURIComponent(item.id)}/wish`, { method: "PUT", body: { wish } });
    await loadWines();
  } catch (error) {
    pageError(error);
  }
}

async function removeWine(item) {
  if (!confirm(`Remove ${wineTitle(item)} and its notes?`)) return;
  try {
    await request(`/api/wines/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    await loadWines();
  } catch (error) {
    pageError(error);
  }
}

function openWineNote(item) {
  wineEditing = item;
  const mine = item.ratings[me.person] ?? { stars: null, note: "", day: null };
  $("wine-dialog-wine").textContent = wineTitle(item);
  fillSelect($("wine-note-stars"), [["", "Not rated"], ["1", "★ 1"], ["2", "★★ 2"], ["3", "★★★ 3"], ["4", "★★★★ 4"], ["5", "★★★★★ 5"]],
    mine.stars ? String(mine.stars) : "");
  $("wine-note-day").value = mine.day ?? today();
  $("wine-note-text").value = mine.note ?? "";
  showMessage($("wine-note-error"), "");
  $("wine-dialog").showModal();
}

$("wine-note-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await request(`/api/wines/${encodeURIComponent(wineEditing.id)}/rating`, { method: "PUT", body: {
      stars: $("wine-note-stars").value ? Number($("wine-note-stars").value) : null,
      day: $("wine-note-day").value || null,
      note: $("wine-note-text").value
    } });
    $("wine-dialog").close();
    await loadWines();
  } catch (error) {
    showMessage($("wine-note-error"), error.message);
  }
});
$("wine-note-cancel").addEventListener("click", () => $("wine-dialog").close());

$("wine-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await request("/api/wines", { method: "POST", body: {
      producer: $("wine-producer").value,
      name: $("wine-name").value,
      style: $("wine-new-style").value,
      country: $("wine-new-country").value,
      region: $("wine-new-region").value,
      grapes: $("wine-new-grapes").value,
      price: $("wine-new-price").value ? Number($("wine-new-price").value) : null
    } });
    $("wine-form").reset();
    showMessage($("wine-error"), "");
    Object.assign(wineFilters, { show: "added", search: "", style: "", country: "", price: "" });
    $("wine-search").value = "";
    await loadWines();
  } catch (error) {
    showMessage($("wine-error"), error.message);
  }
});

$("wine-for").addEventListener("change", () => {
  wineFor = $("wine-for").value;
  loadWines();
});
for (const [id, key] of [["wine-style", "style"], ["wine-country", "country"], ["wine-price", "price"], ["wine-show", "show"]]) {
  $(id).addEventListener("change", () => {
    wineFilters[key] = $(id).value;
    renderWines();
  });
}
$("wine-search").addEventListener("input", () => {
  wineFilters.search = $("wine-search").value;
  renderWines();
});
