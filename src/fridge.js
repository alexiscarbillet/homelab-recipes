// What is in the fridge, and which recipes it makes. The household keeps one shared list of
// fridge items (each with an optional use-by day) and one of staples always in the cupboard
// (salt, oil, flour...). A recipe ingredient counts as "had" when every word of one item or staple
// appears in it, after plurals, accents and a few synonyms are evened out: "chicken" covers
// "boneless chicken thighs", "tomatoes" covers "1 tin chopped tomatoes", "chicken thighs" does not
// cover "chicken breast". Seasonings and optional ingredients never count as missing.

// Words that describe an ingredient without naming it: dropped before comparing.
const DESCRIPTORS = new Set(`a an and or of the to for with in into on at about each few some
  fresh freshly large small medium big little extra whole half halved quarter quartered
  chopped finely roughly diced minced grated sliced thinly thickly shredded crushed peeled cubed beaten
  mince cut pieces piece strips chunks wedges rings matchsticks lengths cubes slices
  raw cooked boiled softened melted cold warm hot room temperature ripe soft firm dried tinned canned
  tin tins can cans jar jars packet pack bag bunch bunches handful sprig sprigs stick sticks clove
  leftover day old good quality plain unsalted salted skinless boneless trimmed rinsed drained
  optional plus more serve serving garnish taste needed
  g kg mg ml cl dl l tsp tbsp cup cups oz lb lbs pinch dash shot shots part parts splash drop drops`.split(/\s+/).filter(Boolean));

// One name for things with several (all singular, after the plural rule below).
const SYNONYMS = new Map(Object.entries({
  zucchini: "courgette", eggplant: "aubergine", cilantro: "coriander", scallion: "spring onion",
  "green onion": "spring onion", shrimp: "prawn", "ground beef": "beef", "ground pork": "pork",
  "ground lamb": "lamb", "ground turkey": "turkey", "ground chicken": "chicken", "bell pepper": "pepper", capsicum: "pepper", "heavy cream": "cream", "double cream": "cream", "single cream": "cream",
  "whipping cream": "cream", "caster sugar": "sugar", "granulated sugar": "sugar", "superfine sugar": "sugar",
  "all purpose flour": "plain flour", "all-purpose flour": "plain flour", yoghurt: "yogurt", chilli: "chili",
  chile: "chili", "rocket": "arugula", "garbanzo": "chickpea", "confectioners sugar": "icing sugar", "powdered sugar": "icing sugar",
  "corn starch": "cornstarch", cornflour: "cornstarch", "baking soda": "bicarbonate soda", "bicarbonate": "bicarbonate soda"
}));
const SYNONYM_PATTERNS = [...SYNONYMS].map(([from, to]) => [new RegExp(`\\b${from}\\b`, "g"), to]);

// The dried spices and seasonings most kitchens keep: covered when the cupboard holds "spices".
const SPICES = [["cumin"], ["paprika"], ["turmeric"], ["cinnamon"], ["nutmeg"], ["allspice"], ["cardamom"], ["cayenne"],
  ["garam", "masala"], ["curry", "powder"], ["chili", "powder"], ["chili", "flake"], ["five", "spice"], ["fenugreek"],
  ["fennel", "seed"], ["mustard", "seed"], ["cumin", "seed"], ["coriander", "seed"], ["ground", "coriander"], ["ground", "ginger"],
  ["star", "anise"], ["bay", "leaf"], ["ground", "clove"], ["sumac"], ["mixed", "spice"], ["ras", "el", "hanout"], ["oregano"],
  ["thyme"], ["seasoning"], ["peppercorn"], ["caraway"], ["saffron"], ["vanilla", "extract"]];

// Ingredients that are never "missing": water, ice, and plain salt and pepper seasoning
// ("salt and freshly ground black pepper").
const SEASONING = new Set(["water", "ice", "cube", "boiling", "salt", "sea", "kosher", "flaky", "pepper", "black", "white", "ground"]);
const seasoning = (words) => words.every((word) => SEASONING.has(word));

export const DEFAULT_STAPLES = ["salt", "black pepper", "oil", "sugar", "plain flour", "vinegar", "baking powder", "spices"];

function singular(word) {
  if (word.length <= 3 || /(ss|us|is)$/.test(word)) return word;
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (/(oes|ches|shes|xes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("ves") && !/(olives|chives|cloves)$/.test(word)) return word.slice(0, -3) + "f";
  if (word.endsWith("s")) return word.slice(0, -1);
  return word;
}

// "1 (400g) tin of Chopped Tomatoes" -> ["tomato"]; synonyms applied to the whole phrase and to words.
export function ingredientWords(text) {
  let phrase = String(text ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/\([^)]*\)/g, " ").replace(/[^a-z\s-]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const words = phrase.split(" ").filter((word) => word && !DESCRIPTORS.has(word)).map(singular);
  phrase = words.join(" ");
  for (const [pattern, to] of SYNONYM_PATTERNS) phrase = phrase.replace(pattern, to);
  return phrase.split(" ").filter(Boolean);
}

// The same ingredient lines come back at every request: their words are kept (bounded).
const wordCache = new Map();
function wordsOf(text) {
  let words = wordCache.get(text);
  if (!words) {
    if (wordCache.size > 50000) wordCache.clear();
    words = ingredientWords(text);
    wordCache.set(text, words);
  }
  return words;
}

// A fridge or cupboard name as it is shown and stored: trimmed, one space, lower case.
export function itemName(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function covers(itemWords, words) {
  return itemWords.length > 0 && itemWords.every((word) => words.includes(word));
}

function optional(entry) {
  return /optional|to serve|serving|garnish|to taste|for frying|for greasing|for dusting|for the (tin|tray|pan|cloth|moulds?)/i
    .test(`${entry.item} ${entry.note ?? ""}`);
}

// recipes: [{ id, course, ingredients }] (ingredients as stored: groups of { qty, unit, item, note });
// items: [{ name, useBy }] in the fridge; staples: [names]. today: "YYYY-MM-DD".
// Returns, for each recipe that uses at least one fridge item and misses at most `maxMissing`
// ingredients: { id, missing: [names], uses: [fridge names], soon: [fridge names near their date] }.
export function fridgeMatches(recipes, items, staples, today, { maxMissing = 2, soonDays = 3 } = {}) {
  const fridge = items.map((item) => ({ ...item, words: ingredientWords(item.name) })).filter((item) => item.words.length);
  const cupboard = staples.filter((name) => name !== "spices").map((name) => ingredientWords(name)).filter((words) => words.length);
  const spices = staples.includes("spices");
  const soonLimit = new Date(`${today}T00:00:00Z`);
  soonLimit.setUTCDate(soonLimit.getUTCDate() + soonDays);
  const soonDay = soonLimit.toISOString().slice(0, 10);
  const results = [];
  for (const recipe of recipes) {
    const entries = (recipe.ingredients ?? []).flatMap((group) => Array.isArray(group.items) ? group.items : [group]);
    const missing = [];
    const uses = new Set();
    for (const entry of entries) {
      const words = wordsOf(entry.item);
      if (!words.length || seasoning(words)) continue;
      const used = fridge.filter((item) => covers(item.words, words));
      if (used.length) {
        for (const item of used) uses.add(item.name);
        continue;
      }
      if (cupboard.some((staple) => covers(staple, words)) || optional(entry)) continue;
      if (spices && SPICES.some((spice) => covers(spice, words))) continue;
      missing.push(entry.item);
      if (missing.length > maxMissing) break;
    }
    if (!uses.size || missing.length > maxMissing) continue;
    const soon = fridge.filter((item) => item.useBy && item.useBy <= soonDay && uses.has(item.name)).map((item) => item.name);
    results.push({ id: recipe.id, missing, uses: [...uses], soon });
  }
  // Fewest missing first, then the ones that save food about to go off, then the most fridge items used.
  return results.sort((a, b) => a.missing.length - b.missing.length || b.soon.length - a.soon.length || b.uses.length - a.uses.length);
}

// The ingredient names the recipes use most, for the input's suggestions (short, plain names).
export function commonIngredients(recipes, limit = 400) {
  const counts = new Map();
  for (const recipe of recipes) {
    for (const entry of (recipe.ingredients ?? []).flatMap((group) => Array.isArray(group.items) ? group.items : [group])) {
      const name = wordsOf(entry.item).join(" ");
      if (!name || name.split(" ").length > 3 || seasoning(name.split(" "))) continue;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name]) => name).sort();
}
