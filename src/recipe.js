// The recipe format, shared by the content repository (recipes/<id>/recipe.json) and the app's
// own form: normalizeRecipe() checks and cleans one recipe, or throws RecipeError with a message
// fit for the person who wrote it. README.md documents the format.

export class RecipeError extends Error {}

export const COURSES = ["breakfast", "starter", "soup", "salad", "main", "side", "basics", "bread", "pastry", "dessert", "drink"];
export const DIFFICULTIES = ["easy", "intermediate", "advanced", "project"];
// Drinks (course "drink"): their kind, and whether they have alcohol (by default from the kind).
export const DRINK_TYPES = ["cocktail", "mocktail", "spirit", "wine", "beer", "cider", "tea", "coffee", "chocolate", "smoothie", "juice", "other"];
const ALCOHOLIC_TYPES = new Set(["cocktail", "spirit", "wine", "beer", "cider"]);
export const ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
const TAG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

// Units written after a quantity ("200 g flour"). Keys are what people type; values are kept.
const UNITS = new Map(Object.entries({
  g: "g", gram: "g", grams: "g", kg: "kg", mg: "mg",
  ml: "ml", cl: "cl", dl: "dl", l: "l", liter: "l", liters: "l", litre: "l", litres: "l",
  tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp", tbsp: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp",
  cup: "cup", cups: "cup", oz: "oz", lb: "lb", lbs: "lb",
  pinch: "pinch", pinches: "pinch", dash: "dash", clove: "clove", cloves: "clove",
  slice: "slice", slices: "slice", can: "can", cans: "can", bunch: "bunch", sprig: "sprig", sprigs: "sprig"
}));
const FRACTIONS = { "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };

function fail(message) {
  throw new RecipeError(message);
}

// Text without control characters; singleLine joins lines.
export function cleanText(value, { field, max, required = false, singleLine = true }) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") fail(`${field} must be text.`);
  let cleaned = value.normalize("NFC").replace(/\r\n?/g, "\n");
  cleaned = singleLine ? cleaned.replace(/\s+/g, " ") : cleaned.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n");
  cleaned = cleaned.replace(/[\p{Cc}\p{Cf}]/gu, (character) => character === "\n" ? "\n" : "").trim();
  if (required && !cleaned) fail(`${field} is required.`);
  if (cleaned.length > max) fail(`${field} can be at most ${max} characters.`);
  return cleaned;
}

function tags(value, field, max = 8) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : fail(`${field} must be a list.`);
  const cleaned = [...new Set(list.map((item) => {
    if (typeof item !== "string") fail(`${field} must be a list of words.`);
    const tag = item.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/[\s_]+/g, "-");
    if (!TAG_PATTERN.test(tag)) fail(`${field}: "${item}" must be letters, digits and dashes (40 at most).`);
    return tag;
  }))];
  if (cleaned.length > max) fail(`${field}: at most ${max}.`);
  return cleaned;
}

function minutes(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (!Number.isInteger(value) || value < 0 || value > 10080) fail(`${field} must be a whole number of minutes (a week at most).`);
  return value;
}

function quantity(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100000) fail(`${field} must be a positive number.`);
  return Math.round(value * 1000) / 1000;
}

function link(value, field) {
  const text = cleanText(value, { field, max: 500 });
  if (!text) return "";
  let url = null;
  try {
    url = new URL(text);
  } catch {
    // below
  }
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    fail(`${field} must be a web address starting with https://.`);
  }
  return url.href;
}

// "1 1/2", "1½", "0.5", "2-3", "1,5" -> [value, max] or null.
function parseAmount(text) {
  const number = (part) => {
    part = part.replace(",", ".");
    let match = part.match(/^(\d+)\s+(\d+)\/(\d+)$/) ?? part.match(/^(\d+)([¼½¾⅓⅔⅛])$/u);
    if (match && match[3]) return Number(match[1]) + Number(match[2]) / Number(match[3]);
    if (match) return Number(match[1]) + FRACTIONS[match[2]];
    if ((match = part.match(/^(\d+)\/(\d+)$/))) return Number(match[1]) / Number(match[2]);
    if (FRACTIONS[part] !== undefined) return FRACTIONS[part];
    return /^\d+(?:\.\d+)?$/.test(part) ? Number(part) : null;
  };
  const range = text.split(/\s*[-–]\s*/);
  const values = range.map(number);
  if (values.some((value) => value === null || !Number.isFinite(value) || value <= 0)) return null;
  return [values[0], values[1] ?? null];
}

// One ingredient line as typed in the app: "200 g flour, sifted", "2-3 cloves garlic", "salt".
export function parseIngredientLine(line) {
  const text = cleanText(line, { field: "An ingredient", max: 200 });
  // Fractions first: "1/2" must not stop at "1".
  const match = text.match(/^((?:\d+\/\d+|\d+(?:[.,]\d+)?(?:\s+\d+\/\d+|[¼½¾⅓⅔⅛])?|[¼½¾⅓⅔⅛])(?:\s*[-–]\s*(?:\d+\/\d+|\d+(?:[.,]\d+)?))?)\s*(.*)$/u);
  let qty = null;
  let qtyMax = null;
  let rest = text;
  if (match) {
    const amount = parseAmount(match[1]);
    if (amount) {
      [qty, qtyMax] = amount;
      rest = match[2];
    }
  }
  let unit = "";
  if (qty !== null) {
    const word = rest.match(/^([A-Za-z]+)\.?\s+(.*)$/);
    if (word && UNITS.has(word[1].toLowerCase())) {
      unit = UNITS.get(word[1].toLowerCase());
      rest = word[2];
    }
  }
  rest = rest.replace(/^of\s+/i, "");
  const comma = rest.indexOf(",");
  const item = (comma > 0 ? rest.slice(0, comma) : rest).trim();
  const note = comma > 0 ? rest.slice(comma + 1).trim() : "";
  return { qty, qtyMax, unit, item: item || text, note };
}

// An ingredient line for the form, from its parts.
export function ingredientLine({ qty, qtyMax, unit, item, note }) {
  const amount = qty === null ? "" : qtyMax ? `${qty}-${qtyMax}` : `${qty}`;
  return [amount, unit, item].filter(Boolean).join(" ") + (note ? `, ${note}` : "");
}

function ingredient(value, where) {
  if (typeof value === "string") return parseIngredientLine(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${where} must be a line of text or an object.`);
  const item = cleanText(value.item, { field: `${where}: item`, max: 120, required: true });
  const qty = quantity(value.qty, `${where}: qty`);
  const qtyMax = quantity(value.qtyMax, `${where}: qtyMax`);
  if (qtyMax !== null && (qty === null || qtyMax <= qty)) fail(`${where}: qtyMax must be more than qty.`);
  return {
    qty,
    qtyMax,
    unit: cleanText(value.unit, { field: `${where}: unit`, max: 20 }),
    item,
    note: cleanText(value.note, { field: `${where}: note`, max: 120 })
  };
}

// Groups of lines: [{ group, items }]. Accepts that, or one flat list of lines/objects.
function groups(value, field, line, maxItems) {
  if (!Array.isArray(value) || value.length === 0) fail(`${field}: at least one is required.`);
  const flat = value.every((entry) => typeof entry === "string" || !Array.isArray(entry?.items));
  const list = flat ? [{ group: "", items: value }] : value;
  let count = 0;
  const result = list.map((entry, index) => {
    if (!entry || typeof entry !== "object" || !Array.isArray(entry.items) || entry.items.length === 0) {
      fail(`${field}: group ${index + 1} needs items.`);
    }
    count += entry.items.length;
    return {
      group: cleanText(entry.group, { field: `${field}: group name`, max: 60 }),
      items: entry.items.map((item, position) => line(item, `${field} ${index + 1}.${position + 1}`))
    };
  });
  if (count > maxItems) fail(`${field}: at most ${maxItems}.`);
  return result;
}

const step = (value, where) => cleanText(typeof value === "object" && value !== null ? value.text : value,
  { field: where, max: 2000, required: true, singleLine: false });

// Checks and cleans a recipe. `id` comes from the folder name (repository) or the app.
export function normalizeRecipe(input, { id } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("A recipe must be a JSON object.");
  if (id !== undefined && !ID_PATTERN.test(id)) fail(`The id "${id}" must be lowercase letters, digits and dashes.`);
  const course = input.course;
  if (!COURSES.includes(course)) fail(`course must be one of: ${COURSES.join(", ")}.`);
  const difficulty = input.difficulty ?? "intermediate";
  if (!DIFFICULTIES.includes(difficulty)) fail(`difficulty must be one of: ${DIFFICULTIES.join(", ")}.`);
  const time = input.time && typeof input.time === "object" ? input.time : {};
  const servings = input.servings ?? null;
  if (servings !== null && (!Number.isInteger(servings) || servings < 1 || servings > 200)) fail("servings must be a whole number from 1 to 200.");
  const source = input.source && typeof input.source === "object" ? input.source : {};
  const drink = drinkFields(course, input.drink);
  return {
    title: cleanText(input.title, { field: "The title", max: 120, required: true }),
    summary: cleanText(input.summary, { field: "The summary", max: 400 }),
    course,
    cuisines: tags(input.cuisines ?? input.cuisine, "cuisines", 4),
    difficulty,
    techniques: tags(input.techniques, "techniques"),
    diets: tags(input.diets, "diets"),
    servings,
    servingsLabel: cleanText(input.servingsLabel, { field: "servingsLabel", max: 30 }),
    prepMinutes: minutes(time.prep, "time.prep"),
    cookMinutes: minutes(time.cook, "time.cook"),
    totalMinutes: minutes(time.total, "time.total"),
    ingredients: groups(input.ingredients, "ingredients", ingredient, 80),
    steps: groups(input.steps, "steps", step, 60),
    notes: cleanText(input.notes, { field: "The notes", max: 4000, singleLine: false }),
    sourceName: cleanText(source.name, { field: "source.name", max: 80 }),
    sourceUrl: link(source.url, "source.url"),
    pairing: cleanText(input.pairing, { field: "pairing", max: 200 }),
    ...drink
  };
}

// { type, alcoholic, glass, garnish } for a drink; empty for food.
function drinkFields(course, value) {
  if (course !== "drink") return { drinkType: "", alcoholic: null, glass: "", garnish: "" };
  const drink = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const type = drink.type ?? "other";
  if (!DRINK_TYPES.includes(type)) fail(`drink.type must be one of: ${DRINK_TYPES.join(", ")}.`);
  if (drink.alcoholic !== undefined && drink.alcoholic !== null && typeof drink.alcoholic !== "boolean") fail("drink.alcoholic must be true or false.");
  return {
    drinkType: type,
    alcoholic: typeof drink.alcoholic === "boolean" ? drink.alcoholic : ALCOHOLIC_TYPES.has(type),
    glass: cleanText(drink.glass, { field: "drink.glass", max: 40 }),
    garnish: cleanText(drink.garnish, { field: "drink.garnish", max: 80 })
  };
}

// The words a search looks in: title, summary, tags and ingredient names, without accents.
export function searchText(recipe) {
  return [
    recipe.title, recipe.summary, recipe.course, recipe.drinkType ?? "", ...recipe.cuisines, ...recipe.techniques, ...recipe.diets,
    ...recipe.ingredients.flatMap((group) => group.items.map((item) => item.item))
  ].join(" ").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// A new id from a title: "Crème brûlée" -> "creme-brulee".
export function slugify(title) {
  const slug = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return slug || "recipe";
}

// The main alcohol of a drink, for its tag and the Spirit filter: the base spirit with the largest
// measured amount (the first one named when none is measured), else the wine, beer or cider, else
// a liqueur. Null for food, alcohol-free drinks and drinks without a known alcohol.
export const SPIRITS = [
  ["gin", /\bgin\b|genever/], ["vodka", /vodka/], ["rum", /\brum\b|rhum/], ["cachaca", /cacha[cç]a/],
  ["tequila", /tequila/], ["mezcal", /mezcal/], ["whisky", /whisk(e)?y|bourbon|scotch|\brye\b/],
  ["brandy", /brandy|cognac|armagnac|calvados|applejack/], ["pisco", /pisco/], ["sake", /\bsake\b/],
  ["absinthe", /absinthe|pastis|ouzo|anisette/]
];
const SECOND = [
  ["sparkling-wine", /champagne|prosecco|\bcava\b|sparkling wine|cr[eé]mant/], ["wine", /\bwine\b|\bport\b|sherry|madeira|marsala/],
  ["beer", /\bbeer\b|lager|\bale\b|stout|porter\b|guinness/], ["cider", /\bcider\b/],
  ["vermouth", /vermouth|lillet|dubonnet/],
  ["liqueur", /liqueur|amaretto|kahl[uú]a|baileys|irish cream|triple sec|cointreau|grand marnier|curacao|cura[cç]ao|schnapps|campari|aperol|chartreuse|b[eé]n[eé]dictine|galliano|frangelico|midori|sambuca|limoncello|cr[eè]me de|chambord|drambuie|maraschino|southern comfort|jägermeister|jagermeister|bitters? liqueur/]
];
const ML = { ml: 1, cl: 10, dl: 100, l: 1000, oz: 30, tbsp: 15, tsp: 5, cup: 240 };

export function mainSpirit(ingredients) {
  const items = (ingredients ?? []).flatMap((entry) => entry && Array.isArray(entry.items) ? entry.items : [entry]);
  const found = (table) => {
    let best = null;
    items.forEach((item, index) => {
      const name = String(item?.item ?? item ?? "").toLowerCase();
      const hit = table.find(([, pattern]) => pattern.test(name));
      if (!hit) return;
      const volume = (item?.qty ?? 0) * (ML[item?.unit] ?? 0);
      if (!best || volume > best.volume) best = { spirit: hit[0], volume, index };
    });
    return best?.spirit ?? null;
  };
  return found(SPIRITS) ?? found(SECOND);
}
