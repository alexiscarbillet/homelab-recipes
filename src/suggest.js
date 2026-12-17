// Suggestions, scored per person as in homelab-movies: the survey (cuisines loved or to discover,
// techniques to learn, how much challenge, weeknight time, ingredients to avoid, drinks), the
// ratings given (a taste profile by cuisine, technique and course), the other person's ratings,
// and what was made lately. Every suggestion carries its reasons, shown in the app.

import { COURSES, DRINK_TYPES, RecipeError, cleanText } from "./recipe.js";

export const CUISINE_CHOICES = [
  "french", "italian", "spanish", "portuguese", "greek", "turkish", "lebanese", "persian", "moroccan",
  "ethiopian", "west-african", "indian", "sri-lankan", "thai", "vietnamese", "chinese", "sichuan",
  "japanese", "korean", "filipino", "indonesian", "malaysian", "mexican", "peruvian", "brazilian",
  "caribbean", "american", "cajun", "british", "german", "scandinavian", "eastern-european", "georgian",
  "quebecois", "israeli", "middle-eastern", "north-african"
];
export const TECHNIQUE_CHOICES = [
  "sourdough", "bread-shaping", "lamination", "choux", "custard", "meringue", "macarons", "caramel",
  "chocolate-tempering", "piping", "fresh-pasta", "dumplings", "braising", "stock", "roasting",
  "grilling", "stir-frying", "deep-frying", "poaching", "sous-vide", "fermentation", "pickling",
  "curing", "smoking"
];
export const DIET_CHOICES = ["vegetarian", "vegan", "pescatarian", "gluten-free", "dairy-free"];
const FEELINGS = ["love", "curious", "no"];
const CHALLENGE = ["comfort", "balanced", "challenge"];
const SPICE = ["mild", "medium", "hot"];
const ALCOHOL = ["yes", "sometimes", "no"];
const TAG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

function fail(message) {
  throw new RecipeError(message);
}

function choice(value, allowed, field, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (!allowed.includes(value)) fail(`${field} must be one of: ${allowed.join(", ")}.`);
  return value;
}

function tagList(value, field, max, allowed = null) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(`${field} must be a list.`);
  const list = [...new Set(value)];
  if (list.length > max) fail(`${field}: at most ${max}.`);
  for (const tag of list) {
    if (typeof tag !== "string" || !TAG.test(tag) || (allowed && !allowed.includes(tag))) fail(`${field}: "${String(tag).slice(0, 40)}" is not a choice.`);
  }
  return list;
}

// Checks and cleans one person's answers.
export function normalizeSurvey(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("The answers must be an object.");
  const cuisines = {};
  const given = input.cuisines ?? {};
  if (typeof given !== "object" || Array.isArray(given)) fail("cuisines must map a cuisine to love, curious or no.");
  const entries = Object.entries(given);
  if (entries.length > 80) fail("cuisines: at most 80.");
  for (const [cuisine, feeling] of entries) {
    if (!TAG.test(cuisine)) fail(`cuisines: "${cuisine.slice(0, 40)}" is not a cuisine.`);
    if (feeling === null || feeling === "") continue;
    cuisines[cuisine] = choice(feeling, FEELINGS, `cuisines.${cuisine}`, null);
  }
  const avoid = input.avoid ?? [];
  if (!Array.isArray(avoid) || avoid.length > 30) fail("avoid: a list of at most 30 ingredients.");
  const drinks = input.drinks && typeof input.drinks === "object" ? input.drinks : {};
  const minutes = input.weeknightMinutes ?? null;
  if (minutes !== null && ![20, 30, 45, 60, 90].includes(minutes)) fail("weeknightMinutes must be 20, 30, 45, 60 or 90.");
  return {
    cuisines,
    courses: tagList(input.courses, "courses", COURSES.length, COURSES),
    techniques: tagList(input.techniques, "techniques", 24),
    challenge: choice(input.challenge, CHALLENGE, "challenge", "balanced"),
    weeknightMinutes: minutes,
    diets: tagList(input.diets, "diets", 8),
    avoid: [...new Set(avoid.map((item, index) => cleanText(item, { field: `avoid ${index + 1}`, max: 40 }).toLowerCase()).filter(Boolean))],
    spice: choice(input.spice, SPICE, "spice", null),
    drinks: {
      alcohol: choice(drinks.alcohol, ALCOHOL, "drinks.alcohol", "sometimes"),
      types: tagList(drinks.types, "drinks.types", DRINK_TYPES.length, DRINK_TYPES)
    },
    wishes: cleanText(input.wishes, { field: "wishes", max: 1000, singleLine: false })
  };
}

export const emptySurvey = () => normalizeSurvey({});

const plain = (text) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const label = (tag) => tag.charAt(0).toUpperCase() + tag.slice(1).replace(/-/g, " ");
const timeOf = (r) => r.totalMinutes ?? ((r.prepMinutes ?? 0) + (r.cookMinutes ?? 0) || null);

// A small number from 0 to 1 that changes each day, so equal scores rotate.
function jitter(day, id) {
  let hash = 2166136261;
  for (const character of `${day}:${id}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return ((hash >>> 0) % 1000) / 1000;
}

// Whether a person's survey rules a recipe out (an ingredient to avoid).
export function avoided(survey, recipe) {
  return survey.avoid.some((word) => recipe.search.includes(plain(word)));
}

const DRINK_WORDS = {
  cocktail: "cocktails", mocktail: "mocktails", spirit: "spirits", wine: "wine", beer: "beer", cider: "cider",
  tea: "tea", coffee: "coffee", chocolate: "hot chocolate", smoothie: "smoothies", juice: "juices", other: "drinks like this"
};

const DIFFICULTY_FIT = {
  comfort: { easy: 1, intermediate: 0, advanced: -1.5, project: -2.5 },
  balanced: { easy: 0, intermediate: 0.3, advanced: 0, project: -1 },
  challenge: { easy: -0.5, intermediate: 0, advanced: 1.5, project: 1 }
};

// recipes: summaries { id, course, cuisines, techniques, diets, difficulty, ..., search, ratings,
// cooked: { times, last } }. Returns Map id -> { score, reasons, challenge, quick } for one person.
export function scoreFor(person, { recipes, surveys, names, day }) {
  const survey = surveys[person] ?? emptySurvey();
  const other = person === "user1" ? "user2" : "user1";
  const profile = new Map();
  for (const recipe of recipes) {
    const stars = recipe.ratings[person];
    if (stars === null || stars === undefined) continue;
    for (const key of keysOf(recipe)) profile.set(key, (profile.get(key) ?? 0) + (stars - 3));
  }
  const dayMs = Date.parse(`${day}T00:00:00Z`);
  const scores = new Map();
  for (const recipe of recipes) {
    if (avoided(survey, recipe)) continue;
    const reasons = [];
    let score = 0;
    let challenge = false;
    const add = (points, reason) => {
      score += points;
      if (reason) reasons.push([points, reason]);
    };
    const drink = recipe.course === "drink";
    if (drink) {
      if (survey.drinks.alcohol === "no" && recipe.alcoholic) continue;
      if (survey.drinks.alcohol === "sometimes" && recipe.alcoholic) add(-0.5);
      if (survey.drinks.types.includes(recipe.drinkType)) add(2, `You like ${DRINK_WORDS[recipe.drinkType]}`);
    }
    const feelings = recipe.cuisines.map((cuisine) => [cuisine, survey.cuisines[cuisine]]);
    const loved = feelings.find(([, feeling]) => feeling === "love");
    const curious = feelings.find(([, feeling]) => feeling === "curious");
    if (loved) add(3, `You love ${label(loved[0])} food`);
    else if (curious) {
      add(2.5, `${label(curious[0])}: on your list to discover`);
      challenge = true;
    }
    if (feelings.some(([, feeling]) => feeling === "no")) add(-5);
    if (!drink && survey.courses.includes(recipe.course)) add(1, `You wanted more ${recipe.course === "main" ? "mains" : recipe.course}`);
    const learn = recipe.techniques.filter((technique) => survey.techniques.includes(technique)).slice(0, 2);
    if (learn.length) {
      add(1.5 * learn.length, `Teaches ${learn.map(label).join(" and ").toLowerCase()}`);
      challenge = true;
    }
    if (survey.diets.length && recipe.diets.some((diet) => survey.diets.includes(diet))) add(1);
    if (!drink) {
      const fit = DIFFICULTY_FIT[survey.challenge][recipe.difficulty] ?? 0;
      add(fit, fit >= 1 ? (survey.challenge === "challenge" ? "A real challenge" : "Easy going") : null);
      if (survey.challenge === "challenge" && ["advanced", "project"].includes(recipe.difficulty)) challenge = true;
    }
    let taste = 0;
    for (const key of keysOf(recipe)) taste += profile.get(key) ?? 0;
    taste = Math.max(-3, Math.min(3, taste * 0.4));
    add(taste, taste >= 1 ? "Like the recipes you rated best" : null);
    const mine = recipe.ratings[person];
    if (mine !== null && mine !== undefined) add((mine - 3) * 1.2, mine >= 4 ? `You gave it ${mine}★` : null);
    const theirs = recipe.ratings[other];
    if (theirs !== null && theirs !== undefined && theirs >= 4) add(0.8, `${theirs}★ from ${names[other]}`);
    if (!recipe.cooked.times) add(1, recipe.ratings[person] === null ? "Never made yet" : null);
    else {
      const days = (dayMs - Date.parse(`${recipe.cooked.last}T00:00:00Z`)) / 86_400_000;
      if (days < 14) add(-4);
      else if (days < 45) add(-1.5);
    }
    add(jitter(day, recipe.id) * 0.8);
    const time = timeOf(recipe);
    scores.set(recipe.id, {
      score,
      challenge: challenge && !recipe.cooked.times,
      quick: time !== null && time <= (survey.weeknightMinutes ?? 45),
      again: (mine ?? 0) >= 4 && recipe.cooked.times > 0 && (dayMs - Date.parse(`${recipe.cooked.last}T00:00:00Z`)) / 86_400_000 > 45,
      reasons: reasons.filter(([points]) => points > 0).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, reason]) => reason)
    });
  }
  return scores;
}

function keysOf(recipe) {
  return [`course:${recipe.course}`, ...recipe.cuisines.map((c) => `cuisine:${c}`), ...recipe.techniques.map((t) => `technique:${t}`)];
}

// Both people: a recipe both would enjoy (the lower score counts more), ruled out if either avoids it.
function combine(first, second, names) {
  const result = new Map();
  for (const [id, a] of first) {
    const b = second.get(id);
    if (!b) continue;
    result.set(id, {
      score: (a.score + b.score) / 2 - Math.abs(a.score - b.score) * 0.3,
      challenge: a.challenge || b.challenge,
      quick: a.quick && b.quick,
      again: a.again || b.again,
      reasons: [...a.reasons.slice(0, 1).map((r) => `${names.user1}: ${r}`), ...b.reasons.slice(0, 1).map((r) => `${names.user2}: ${r}`)]
    });
  }
  return result;
}

// The suggestion page: sections of recipe ids with their reasons, no recipe twice.
export function suggestions(target, context) {
  const scores = target === "both"
    ? combine(scoreFor("user1", context), scoreFor("user2", context), context.names)
    : scoreFor(target, context);
  const byId = new Map(context.recipes.map((recipe) => [recipe.id, recipe]));
  const used = new Set();
  const section = (id, title, note, filter, count) => {
    const items = [...scores].filter(([recipeId, entry]) => !used.has(recipeId) && filter(byId.get(recipeId), entry))
      .sort((a, b) => b[1].score - a[1].score).slice(0, count)
      .map(([recipeId, entry]) => {
        used.add(recipeId);
        return { id: recipeId, reasons: entry.reasons };
      });
    return { id, title, note, items };
  };
  const food = (recipe) => recipe.course !== "drink";
  return [
    section("new", "Something new", "A cuisine to discover, a technique to learn, or a challenge.", (r, e) => food(r) && e.challenge && e.score > 0, 6),
    section("quick", "Quick tonight", "Ready within the weeknight time of the survey.", (r, e) => food(r) && e.quick && ["main", "soup", "salad"].includes(r.course) && e.score > -2, 6),
    section("again", "Make it again", "Loved, and not made for a while.", (r, e) => food(r) && e.again, 6),
    section("for-you", "For you", "The best matches for what you like.", (r, e) => food(r) && e.score > -2, 9),
    section("drinks", "Something to drink", "Cocktails, teas, coffees and more.", (r) => !food(r), 6)
  ].filter((entry) => entry.items.length);
}
