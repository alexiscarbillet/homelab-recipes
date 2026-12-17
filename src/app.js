import { createHash, randomUUID } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { createContent, recipeColumns } from "./content.js";
import { createDatabase, defaultDatabasePath, listPeople, PEOPLE, renamePerson } from "./database.js";
import { authzMetrics, identityFromRequest, recordDenied, userList } from "./identity.js";
import { commonIngredients, fridgeMatches, itemName } from "./fridge.js";
import { INGREDIENT_KINDS, INGREDIENTS, ingredientPattern, pickOfDay } from "./ingredients.js";
import { pairingHint } from "./pairing.js";
import { PRICE_LABELS, recommendWines, saqSearch, STYLE_IDS, WINE_STYLES, WINES } from "./wines.js";
import { cleanText, COURSES, DIFFICULTIES, DRINK_TYPES, mainSpirit, normalizeRecipe, RecipeError, slugify } from "./recipe.js";
import { avoided, CUISINE_CHOICES, DIET_CHOICES, emptySurvey, normalizeSurvey, suggestions, TECHNIQUE_CHOICES } from "./suggest.js";

const MAX_BODY_BYTES = 128 * 1024;
const MAX_NAME_LENGTH = 40;
const MAX_APP_RECIPES = 2000;
const MAX_LISTS = 50;
// Uploaded photos: JPEG only (the page re-encodes them to at most 2000 px), 4 MiB each.
const MAX_PHOTO_UPLOAD = 4 * 1024 * 1024;
const MAX_PHOTOS_PER_RECIPE = 60;
const MAX_PHOTOS = 5000;
const NOT_LINKED = "Your certificate is not linked to one of the two people: you can look, but not rate, comment or change anything.";
const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../public");
const STATIC_FILES = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/cuts.js", ["cuts.js", "text/javascript; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/favicon.svg", ["favicon.svg", "image/svg+xml"]],
  ["/icon-192.png", ["icon-192.png", "image/png"]],
  ["/icon-512.png", ["icon-512.png", "image/png"]],
  ["/icon-maskable.png", ["icon-maskable.png", "image/png"]],
  ["/apple-touch-icon.png", ["apple-touch-icon.png", "image/png"]],
  ["/manifest.webmanifest", ["manifest.webmanifest", "application/manifest+json; charset=utf-8"]]
]);
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer"
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function logError(event, error, request) {
  console.error(JSON.stringify({
    level: "error",
    event,
    method: request.method,
    path: new URL(request.url, "http://localhost").pathname,
    message: error.message
  }));
}

// Large replies (the recipe list is about 700 KB with a thousand recipes) are gzipped when the
// browser accepts it.
function sendJson(response, status, value) {
  let body = Buffer.from(JSON.stringify(value));
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...SECURITY_HEADERS
  };
  if (body.length > 4096 && /\bgzip\b/.test(response.req?.headers["accept-encoding"] ?? "")) {
    body = gzipSync(body);
    headers["Content-Encoding"] = "gzip";
    headers.Vary = "Accept-Encoding";
  }
  headers["Content-Length"] = body.length;
  response.writeHead(status, headers);
  response.end(body);
}

// Static files are small and fixed per image: kept in memory with a gzip copy and a content ETag,
// so browsers revalidate with a 304. Outside production they are re-read on each request.
const staticCache = new Map();

function loadStatic(filename) {
  let entry = staticCache.get(filename);
  if (!entry || process.env.NODE_ENV !== "production") {
    const body = readFileSync(join(PUBLIC_DIR, filename));
    entry = {
      body,
      gzip: gzipSync(body),
      etag: `"${createHash("sha256").update(body).digest("base64url").slice(0, 27)}"`
    };
    staticCache.set(filename, entry);
  }
  return entry;
}

function sendStatic(response, pathname, request) {
  const file = STATIC_FILES.get(pathname);
  if (!file) {
    return false;
  }
  const [filename, contentType] = file;
  const { body, gzip, etag } = loadStatic(filename);
  const headers = {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
    ...SECURITY_HEADERS,
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    "ETag": etag,
    "Vary": "Accept-Encoding"
  };
  if (request.headers["if-none-match"] === etag) {
    response.writeHead(304, headers);
    response.end();
    return true;
  }
  const useGzip = /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
  if (useGzip) {
    headers["Content-Encoding"] = "gzip";
  }
  headers["Content-Length"] = (useGzip ? gzip : body).length;
  response.writeHead(200, headers);
  response.end(useGzip ? gzip : body);
  return true;
}

// A JPEG upload, as raw bytes.
function readPhoto(request) {
  return new Promise((resolveBody, rejectBody) => {
    if ((request.headers["content-type"] ?? "").toLowerCase() !== "image/jpeg") {
      request.resume();
      rejectBody(new HttpError(415, "Content-Type must be image/jpeg."));
      return;
    }
    const chunks = [];
    let length = 0;
    let oversized = false;
    request.on("data", (chunk) => {
      length += chunk.length;
      if (length > MAX_PHOTO_UPLOAD) {
        if (!oversized) {
          oversized = true;
          rejectBody(new HttpError(413, "The photo is too large (4 MB at most)."));
        }
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      if (oversized) return;
      const bytes = Buffer.concat(chunks);
      // A JPEG starts with FF D8 FF and ends with FF D9.
      if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff
        || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
        rejectBody(new HttpError(400, "The photo must be a JPEG image."));
        return;
      }
      resolveBody(bytes);
    });
    request.on("error", rejectBody);
  });
}

function readJson(request) {
  return new Promise((resolveBody, rejectBody) => {
    const contentType = request.headers["content-type"] ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      request.resume();
      rejectBody(new HttpError(415, "Content-Type must be application/json."));
      return;
    }
    const chunks = [];
    let length = 0;
    let oversized = false;
    request.on("data", (chunk) => {
      length += chunk.length;
      if (length > MAX_BODY_BYTES) {
        if (!oversized) {
          oversized = true;
          rejectBody(new HttpError(413, "Request body is too large."));
        }
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      if (oversized) {
        return;
      }
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          throw new Error("not an object");
        }
        resolveBody(value);
      } catch {
        rejectBody(new HttpError(400, "Request body must be a JSON object."));
      }
    });
    request.on("error", rejectBody);
  });
}

function routeMatch(pathname, pattern) {
  const match = pathname.match(pattern);
  if (!match) {
    return null;
  }
  try {
    return match.slice(1).map(decodeURIComponent);
  } catch {
    throw new HttpError(400, "Resource ID is not valid URL encoding.");
  }
}

function withTransaction(database, callback) {
  database.exec("BEGIN");
  try {
    const value = callback();
    database.exec("COMMIT");
    return value;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function text(value, options) {
  try {
    return cleanText(value, options);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
}

function nameInput(value, field = "a name") {
  const name = typeof value === "string" ? value.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  if (name.length < 1 || name.length > MAX_NAME_LENGTH || /[\p{Cc}\p{Cf}<>]/u.test(name)) {
    throw new HttpError(400, `Choose ${field} of 1 to ${MAX_NAME_LENGTH} characters, without < or >.`);
  }
  return name;
}

function dayInput(value) {
  const match = typeof value === "string" ? value.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
  const date = match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
  if (!date || date.toISOString().slice(0, 10) !== value || date.getUTCFullYear() < 1900) {
    throw new HttpError(400, "The day must be a valid date (YYYY-MM-DD).");
  }
  return value;
}

function surveyInput(payload) {
  try {
    return normalizeSurvey(payload);
  } catch (error) {
    if (error instanceof RecipeError) throw new HttpError(400, error.message);
    throw error;
  }
}

// Today in the server's time zone (TZ), as the other homelab apps' daily features.
function localDay(date) {
  const two = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function shiftDay(day, days) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

// A stable index from a day and a salt (FNV-1a).
function dayHash(day, salt) {
  let hash = 2166136261;
  for (const character of `${salt}:${day}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function recipeInput(payload) {
  try {
    return normalizeRecipe(payload);
  } catch (error) {
    if (error instanceof RecipeError) throw new HttpError(400, error.message);
    throw error;
  }
}

const parse = (json) => JSON.parse(json);
const PHOTO_ID = /^[0-9a-f-]{36}$/;
const uploadUrl = (id) => `/uploads/${id}.jpg`;
// The picture of a recipe: the cover chosen in the app, else the repository's photo.
const photoUrl = (row) => row.cover_photo ? uploadUrl(row.cover_photo)
  : row.photo ? `/photos/${encodeURIComponent(row.id)}?v=${row.repo_hash.slice(0, 12)}` : "";

// ---------------------------------------------------------------- metrics

function fileSizeOrZero(path) {
  try {
    return statSync(path).size;
  } catch (error) {
    if (error.code === "ENOENT") {
      return 0;
    }
    throw error;
  }
}

function metricsText(app) {
  const { database, dbPath, content } = app;
  const queryStart = performance.now();
  database.prepare("SELECT 1").get();
  const queryDuration = (performance.now() - queryStart) / 1000;
  const dbSize = dbPath === ":memory:" ? 0 : fileSizeOrZero(resolve(dbPath));
  const walSize = dbPath === ":memory:" ? 0 : fileSizeOrZero(resolve(`${dbPath}-wal`));
  const recipes = database.prepare("SELECT origin, COUNT(*) AS count FROM recipes WHERE retired = 0 GROUP BY origin").all();
  const count = (table) => database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
  return [
    "# HELP homelab_recipes_db_up Whether the SQLite database can answer a query.",
    "# TYPE homelab_recipes_db_up gauge",
    "homelab_recipes_db_up 1",
    "# HELP homelab_recipes_db_size_bytes Size of the SQLite database file.",
    "# TYPE homelab_recipes_db_size_bytes gauge",
    `homelab_recipes_db_size_bytes ${dbSize}`,
    "# HELP homelab_recipes_db_wal_size_bytes Size of the SQLite write-ahead log.",
    "# TYPE homelab_recipes_db_wal_size_bytes gauge",
    `homelab_recipes_db_wal_size_bytes ${walSize}`,
    "# HELP homelab_recipes_db_query_duration_seconds Duration of a simple SQLite health query.",
    "# TYPE homelab_recipes_db_query_duration_seconds gauge",
    `homelab_recipes_db_query_duration_seconds ${queryDuration}`,
    "# HELP homelab_recipes_recipes Recipes shown in the app, by origin (repo: the content repository; app: written in the app).",
    "# TYPE homelab_recipes_recipes gauge",
    ...["repo", "app"].map((origin) => `homelab_recipes_recipes{origin="${origin}"} ${recipes.find((row) => row.origin === origin)?.count ?? 0}`),
    "# HELP homelab_recipes_ratings Ratings given, both people together.",
    "# TYPE homelab_recipes_ratings gauge",
    `homelab_recipes_ratings ${count("ratings")}`,
    "# HELP homelab_recipes_cooked Times a recipe was marked as made, both people together.",
    "# TYPE homelab_recipes_cooked gauge",
    `homelab_recipes_cooked ${count("cooked")}`,
    "# HELP homelab_recipes_photos Photos uploaded in the app.",
    "# TYPE homelab_recipes_photos gauge",
    `homelab_recipes_photos ${count("photos")}`,
    "# HELP homelab_recipes_photos_size_bytes Size of the uploaded photos.",
    "# TYPE homelab_recipes_photos_size_bytes gauge",
    `homelab_recipes_photos_size_bytes ${app.database.prepare("SELECT COALESCE(SUM(bytes), 0) AS bytes FROM photos").get().bytes}`,
    "# HELP homelab_recipes_comments Comments on recipes.",
    "# TYPE homelab_recipes_comments gauge",
    `homelab_recipes_comments ${count("comments")}`,
    ""
  ].join("\n") + content.metrics() + authzMetrics();
}

function sendMetrics(response, app) {
  response.writeHead(200, {
    "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(metricsText(app));
}

// Only Prometheus metrics, on their own port (METRICS_PORT) so the app port can stay reachable
// from Traefik only.
export function createMetricsServer(app) {
  return createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    try {
      if (request.method === "GET" && pathname === "/metrics") {
        return sendMetrics(response, app);
      }
      return sendJson(response, 404, { error: "Not found." });
    } catch (error) {
      logError("metrics_failed", error, request);
      return sendJson(response, 500, { error: "Internal server error." });
    }
  });
}

// ---------------------------------------------------------------- the app

export function createApp({
  dbPath = defaultDatabasePath(),
  env = process.env,
  clock = () => new Date(),
  contentOptions = {},
  photosDir = process.env.PHOTOS_DIR || join(dirname(resolve(dbPath)), "photos")
} = {}) {
  const database = createDatabase(dbPath);
  mkdirSync(photosDir, { recursive: true });
  const photoFile = (id) => join(photosDir, `${id}.jpg`);
  const removePhotoFiles = (ids) => {
    for (const id of ids) rmSync(photoFile(id), { force: true });
  };
  const content = createContent(database, { clock, ...contentOptions });
  const separateMetrics = Boolean(env.METRICS_PORT);
  // PEOPLE: the certificate names of user1 and user2, in that order ("alice,bob").
  const usernames = [...userList(env.PEOPLE)].slice(0, PEOPLE.length);
  const personOf = (identity) => PEOPLE[usernames.indexOf(identity.user)] ?? null;
  const now = () => clock().toISOString();

  // Everybody with a household certificate reads every recipe. Writing (rating, comments, lists,
  // recipes) needs to be one of the two people in PEOPLE; each person changes only their own
  // ratings, favorites, lists, comments and "made it" entries. Recipes are shared: either person
  // edits any of them.
  function signedIn(request) {
    const identity = identityFromRequest(request, env);
    if (!identity) {
      recordDenied({
        reason: "unauthenticated",
        action: "recipes.api",
        path: new URL(request.url, "http://localhost").pathname
      });
      throw new HttpError(401, "Open this page with your personal lab certificate.");
    }
    return { identity, person: personOf(identity) };
  }

  function forbid(identity, action, pathname, message) {
    recordDenied({ reason: "forbidden", action, identity, path: pathname });
    throw new HttpError(403, message);
  }

  function linked(me, action, pathname) {
    if (!me.person) {
      forbid(me.identity, action, pathname, NOT_LINKED);
    }
  }

  function recipeRow(id) {
    const row = database.prepare("SELECT * FROM recipes WHERE id = ?").get(id);
    if (!row) throw new HttpError(404, "Recipe not found.");
    return row;
  }

  // The built-in wines and the ones added in the app, in one shape (wines.js).
  const STYLE_BODY = { sparkling: 2, "crisp-white": 2, "aromatic-white": 2, "rich-white": 3, rose: 2, "light-red": 2, "medium-red": 3, "full-red": 4, sweet: 3, fortified: 4 };
  function allWines() {
    const added = database.prepare("SELECT * FROM wines_added ORDER BY added_at").all().map((row) => ({
      id: row.id, producer: row.producer, name: row.name, country: row.country, region: row.region,
      grapes: parse(row.grapes), style: row.style, price: row.price ?? 2, body: STYLE_BODY[row.style] ?? 3,
      about: "", pairs: "", dish: "", addedBy: row.added_by
    }));
    return [...WINES.map((item) => ({ ...item, addedBy: null })), ...added];
  }

  function wineOf(id) {
    const item = allWines().find((entry) => entry.id === id);
    if (!item) throw new HttpError(404, "Wine not found.");
    return item;
  }

  function ratingsOf(id) {
    const ratings = { user1: null, user2: null };
    for (const row of database.prepare("SELECT person, stars FROM ratings WHERE recipe_id = ?").all(id)) ratings[row.person] = row.stars;
    return ratings;
  }

  function summaryView(row, extra) {
    return {
      id: row.id,
      origin: row.origin,
      title: row.title,
      summary: row.summary,
      course: row.course,
      cuisines: parse(row.cuisines),
      difficulty: row.difficulty,
      techniques: parse(row.techniques),
      diets: parse(row.diets),
      prepMinutes: row.prep_minutes,
      cookMinutes: row.cook_minutes,
      totalMinutes: row.total_minutes,
      photo: photoUrl(row),
      search: row.search,
      retired: row.retired === 1,
      drinkType: row.drink_type,
      alcoholic: row.alcoholic === null ? null : row.alcoholic === 1,
      // The main alcohol of a drink (gin, rum, wine...), from its ingredients: a tag and a filter.
      spirit: row.course === "drink" && row.alcoholic !== 0 ? mainSpirit(parse(row.ingredients)) : null,
      ...extra
    };
  }

  // Every recipe for the list page, with both ratings and the signed-in person's favorites and
  // lists. The page filters and sorts them itself: a few hundred recipes are small.
  function allRecipes(me) {
    const ratings = new Map();
    for (const row of database.prepare("SELECT recipe_id, person, stars FROM ratings").all()) {
      const entry = ratings.get(row.recipe_id) ?? { user1: null, user2: null };
      entry[row.person] = row.stars;
      ratings.set(row.recipe_id, entry);
    }
    const favorites = new Set(me.person
      ? database.prepare("SELECT recipe_id FROM favorites WHERE person = ?").all(me.person).map((row) => row.recipe_id) : []);
    const lists = new Map();
    if (me.person) {
      for (const row of database.prepare(`
        SELECT list_recipes.recipe_id, list_recipes.list_id FROM list_recipes
        JOIN lists ON lists.id = list_recipes.list_id WHERE lists.owner = ?
      `).all(me.person)) {
        lists.set(row.recipe_id, [...(lists.get(row.recipe_id) ?? []), row.list_id]);
      }
    }
    const cooked = new Map(database.prepare("SELECT recipe_id, COUNT(*) AS times, MAX(day) AS last FROM cooked GROUP BY recipe_id").all()
      .map((row) => [row.recipe_id, { times: row.times, last: row.last }]));
    return database.prepare("SELECT * FROM recipes WHERE retired = 0 ORDER BY title COLLATE NOCASE").all().map((row) => summaryView(row, {
      ratings: ratings.get(row.id) ?? { user1: null, user2: null },
      favorite: favorites.has(row.id),
      lists: lists.get(row.id) ?? [],
      cooked: cooked.get(row.id) ?? { times: 0, last: null },
      createdAt: row.created_at
    }));
  }

  function myLists(person) {
    if (!person) return [];
    return database.prepare(`
      SELECT lists.id, lists.name, COUNT(list_recipes.recipe_id) AS count FROM lists
      LEFT JOIN list_recipes ON list_recipes.list_id = lists.id
      WHERE lists.owner = ? GROUP BY lists.id ORDER BY lists.name COLLATE NOCASE
    `).all(person);
  }

  function fullView(row, me) {
    const comments = database.prepare("SELECT * FROM comments WHERE recipe_id = ? ORDER BY created_at").all(row.id)
      .map((comment) => ({ id: comment.id, author: comment.author, body: comment.body, createdAt: comment.created_at, updatedAt: comment.updated_at }));
    const cooked = database.prepare("SELECT * FROM cooked WHERE recipe_id = ? ORDER BY day DESC, created_at DESC").all(row.id)
      .map((entry) => ({ id: entry.id, person: entry.person, day: entry.day, note: entry.note }));
    return summaryView(row, {
      servings: row.servings,
      servingsLabel: row.servings_label,
      ingredients: parse(row.ingredients),
      steps: parse(row.steps),
      notes: row.notes,
      source: { name: row.source_name, url: row.source_url },
      pairing: row.pairing,
      pairingHint: row.pairing ? null : pairingHint({
        course: row.course, title: row.title, ingredients: parse(row.ingredients),
        techniques: parse(row.techniques), cuisines: parse(row.cuisines)
      }),
      glass: row.glass,
      garnish: row.garnish,
      createdBy: row.created_by,
      editedBy: row.edited_by,
      editedAt: row.edited_at,
      ratings: ratingsOf(row.id),
      favorite: Boolean(me.person && database.prepare("SELECT 1 FROM favorites WHERE person = ? AND recipe_id = ?").get(me.person, row.id)),
      lists: me.person ? database.prepare(`
        SELECT list_recipes.list_id AS id FROM list_recipes JOIN lists ON lists.id = list_recipes.list_id
        WHERE lists.owner = ? AND list_recipes.recipe_id = ?`).all(me.person, row.id).map((entry) => entry.id) : [],
      comments,
      cooked,
      cover: row.cover_photo,
      photos: database.prepare("SELECT * FROM photos WHERE recipe_id = ? ORDER BY created_at DESC").all(row.id)
        .map((photo) => ({ id: photo.id, url: uploadUrl(photo.id), person: photo.person, caption: photo.caption, cookedId: photo.cooked_id, createdAt: photo.created_at }))
    });
  }

  function saveRecipe(id, recipe, me, { create }) {
    const columns = recipeColumns(recipe);
    const names = Object.keys(columns);
    const at = now();
    if (create) {
      database.prepare(`INSERT INTO recipes (id, origin, ${names.join(", ")}, created_by, created_at, updated_at)
        VALUES (?, 'app', ${names.map(() => "?").join(", ")}, ?, ?, ?)`).run(id, ...Object.values(columns), me.person, at, at);
    } else {
      database.prepare(`UPDATE recipes SET ${names.map((name) => `${name} = ?`).join(", ")}, edited_by = ?, edited_at = ?, updated_at = ?
        WHERE id = ?`).run(...Object.values(columns), me.person, at, at, id);
    }
  }

  function surveysByPerson() {
    const surveys = { user1: null, user2: null };
    const updated = { user1: null, user2: null };
    for (const row of database.prepare("SELECT person, answers, updated_at FROM surveys").all()) {
      surveys[row.person] = normalizeSurvey(parse(row.answers));
      updated[row.person] = row.updated_at;
    }
    return { surveys, updated };
  }

  function suggestionContext(me) {
    const { surveys } = surveysByPerson();
    const names = Object.fromEntries(listPeople(database).map((person) => [person.id, person.name]));
    return {
      recipes: allRecipes(me),
      surveys: { user1: surveys.user1 ?? emptySurvey(), user2: surveys.user2 ?? emptySurvey() },
      names,
      day: localDay(clock())
    };
  }

  // The recipes whose ingredients (or title) name an ingredient of the day.
  function usingIngredient(ingredient) {
    const pattern = ingredientPattern(ingredient);
    return database.prepare("SELECT id, search FROM recipes WHERE retired = 0 ORDER BY title COLLATE NOCASE").all()
      .filter((row) => pattern.test(row.search)).map((row) => row.id);
  }

  // The recipe, drink and ingredient of the day: chosen at the first visit of the day and kept.
  // Not one picked in the last 60 days, nor one with an ingredient either person avoids.
  function todayPicks() {
    const day = localDay(clock());
    const live = (id) => id && database.prepare("SELECT 1 FROM recipes WHERE id = ? AND retired = 0").get(id);
    let pick = database.prepare("SELECT * FROM daily_picks WHERE day = ?").get(day);
    const { surveys } = surveysByPerson();
    const people = [surveys.user1, surveys.user2].filter(Boolean);
    const rows = database.prepare("SELECT id, course, search, alcoholic FROM recipes WHERE retired = 0 ORDER BY id").all()
      .filter((row) => !people.some((survey) => avoided(survey, row)));
    const choose = (candidates, column, salt) => {
      if (!candidates.length) return null;
      const recent = new Set(database.prepare(`SELECT ${column} AS id FROM daily_picks WHERE day >= ? AND day < ?`)
        .all(shiftDay(day, -60), day).map((entry) => entry.id));
      const fresh = candidates.filter((row) => !recent.has(row.id));
      const pool = fresh.length ? fresh : candidates;
      return pool[dayHash(day, salt) % pool.length].id;
    };
    const food = rows.filter((row) => !["drink", "basics"].includes(row.course));
    const noAlcohol = people.some((survey) => survey.drinks.alcohol === "no");
    const drinks = rows.filter((row) => row.course === "drink" && !(noAlcohol && row.alcoholic === 1));
    if (!pick || (!live(pick.recipe_id) && food.length) || (!live(pick.drink_id) && drinks.length)) {
      // Among the ingredients some recipe uses, when there are any.
      // Not the everyday vegetables, fruit and nuts: the day's ingredient is one to discover.
      const rare = INGREDIENTS.filter((entry) => !entry.common);
      const used = rare.filter((entry) => usingIngredient(entry).length);
      const pool = used.length ? used : rare;
      const ingredient = pick?.ingredient ?? pool[pickOfDay(pool.length, day)].name;
      pick = {
        day,
        recipe_id: live(pick?.recipe_id) ? pick.recipe_id : choose(food, "recipe_id", "recipe"),
        drink_id: live(pick?.drink_id) ? pick.drink_id : choose(drinks, "drink_id", "drink"),
        ingredient
      };
      database.prepare(`INSERT INTO daily_picks (day, recipe_id, drink_id, ingredient) VALUES (?, ?, ?, ?)
        ON CONFLICT (day) DO UPDATE SET recipe_id = excluded.recipe_id, drink_id = excluded.drink_id`)
        .run(day, pick.recipe_id, pick.drink_id, pick.ingredient);
    }
    const ingredient = INGREDIENTS.find((entry) => entry.name === pick.ingredient) ?? INGREDIENTS[0];
    const using = usingIngredient(ingredient).slice(0, 8);
    return {
      day,
      recipe: pick.recipe_id,
      drink: pick.drink_id,
      ingredient: { name: ingredient.name, about: ingredient.about, tip: ingredient.tip, recipes: using }
    };
  }

  function syncView(me) {
    const { state } = content;
    const view = {
      commit: state.commit ? state.commit.slice(0, 7) : null,
      lastSuccessAt: state.lastSuccessAt ? new Date(state.lastSuccessAt).toISOString() : null,
      failing: Boolean(state.error)
    };
    // The details are for the admin: they name files of the private repository.
    if (me.identity.role === "admin") {
      view.error = state.error;
      view.invalid = state.invalid;
    }
    return view;
  }

  function ownList(me, id, pathname) {
    const row = database.prepare("SELECT * FROM lists WHERE id = ?").get(id);
    if (row && row.owner !== me.person) {
      recordDenied({ reason: "forbidden", action: "list.write", identity: me.identity, path: pathname });
    }
    if (!row || row.owner !== me.person) throw new HttpError(404, "List not found.");
    return row;
  }

  async function handleApi(request, response, url) {
    const { pathname } = url;
    const method = request.method;
    const me = signedIn(request);
    let match;

    if (method === "GET" && pathname === "/api/me") {
      return sendJson(response, 200, {
        user: { username: me.identity.user, role: me.identity.role, person: me.person },
        people: listPeople(database),
        courses: COURSES,
        difficulties: DIFFICULTIES,
        drinkTypes: DRINK_TYPES
      });
    }

    if ((match = routeMatch(pathname, /^\/api\/people\/(user[12])$/)) && method === "PUT") {
      if (match[0] !== me.person) {
        forbid(me.identity, "person.rename", pathname, "You can only change your own name.");
      }
      renamePerson(database, match[0], nameInput((await readJson(request)).name));
      return sendJson(response, 200, { people: listPeople(database) });
    }

    if (method === "GET" && pathname === "/api/recipes") {
      return sendJson(response, 200, { recipes: allRecipes(me), lists: myLists(me.person), sync: syncView(me) });
    }

    if (method === "POST" && pathname === "/api/recipes") {
      linked(me, "recipe.write", pathname);
      const recipe = recipeInput(await readJson(request));
      const id = withTransaction(database, () => {
        const { count } = database.prepare("SELECT COUNT(*) AS count FROM recipes WHERE origin = 'app'").get();
        if (count >= MAX_APP_RECIPES) throw new HttpError(400, `At most ${MAX_APP_RECIPES} recipes can be written in the app.`);
        // An id from the title, made unique: "my-" keeps it apart from the repository's folders.
        const base = `my-${slugify(recipe.title)}`.slice(0, 70);
        let candidate = base;
        for (let n = 2; database.prepare("SELECT 1 FROM recipes WHERE id = ?").get(candidate); n += 1) candidate = `${base}-${n}`;
        saveRecipe(candidate, recipe, me, { create: true });
        return candidate;
      });
      return sendJson(response, 201, { recipe: fullView(recipeRow(id), me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)$/))) {
      const [id] = match;
      if (method === "GET") {
        return sendJson(response, 200, { recipe: fullView(recipeRow(id), me) });
      }
      if (method === "PUT") {
        linked(me, "recipe.write", pathname);
        recipeRow(id);
        saveRecipe(id, recipeInput(await readJson(request)), me, { create: false });
        return sendJson(response, 200, { recipe: fullView(recipeRow(id), me) });
      }
      if (method === "DELETE") {
        linked(me, "recipe.write", pathname);
        const row = recipeRow(id);
        if (row.origin !== "app") {
          throw new HttpError(409, "This recipe comes from the collection and cannot be deleted here.");
        }
        const photos = database.prepare("SELECT id FROM photos WHERE recipe_id = ?").all(id).map((photo) => photo.id);
        database.prepare("DELETE FROM recipes WHERE id = ?").run(id);
        removePhotoFiles(photos);
        return sendJson(response, 200, { deleted: true });
      }
    }

    // Back to the repository's version: the next import (run now) updates it again.
    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/reset$/)) && method === "POST") {
      linked(me, "recipe.write", pathname);
      const row = recipeRow(match[0]);
      if (row.origin !== "repo" || !row.edited_at) throw new HttpError(409, "This recipe has no changes to undo.");
      database.prepare("UPDATE recipes SET edited_at = NULL, edited_by = NULL, repo_hash = '' WHERE id = ?").run(row.id);
      // Without a fetched repository, the next successful sync brings it back.
      if (content.state.commit) content.runImport();
      return sendJson(response, 200, { recipe: fullView(recipeRow(row.id), me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/rating$/)) && method === "PUT") {
      linked(me, "rating.write", pathname);
      const row = recipeRow(match[0]);
      const { stars } = await readJson(request);
      if (stars === null) {
        database.prepare("DELETE FROM ratings WHERE recipe_id = ? AND person = ?").run(row.id, me.person);
      } else if (Number.isInteger(stars) && stars >= 1 && stars <= 5) {
        database.prepare(`INSERT INTO ratings (recipe_id, person, stars, updated_at) VALUES (?, ?, ?, ?)
          ON CONFLICT (recipe_id, person) DO UPDATE SET stars = excluded.stars, updated_at = excluded.updated_at`)
          .run(row.id, me.person, stars, now());
      } else {
        throw new HttpError(400, "A rating is 1 to 5 stars, or null to remove it.");
      }
      return sendJson(response, 200, { ratings: ratingsOf(row.id) });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/favorite$/)) && method === "PUT") {
      linked(me, "favorite.write", pathname);
      const row = recipeRow(match[0]);
      const { favorite } = await readJson(request);
      if (typeof favorite !== "boolean") throw new HttpError(400, "favorite must be true or false.");
      if (favorite) {
        database.prepare("INSERT OR IGNORE INTO favorites (recipe_id, person, created_at) VALUES (?, ?, ?)").run(row.id, me.person, now());
      } else {
        database.prepare("DELETE FROM favorites WHERE recipe_id = ? AND person = ?").run(row.id, me.person);
      }
      return sendJson(response, 200, { favorite });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/comments$/)) && method === "POST") {
      linked(me, "comment.write", pathname);
      const row = recipeRow(match[0]);
      const body = text((await readJson(request)).body, { field: "The comment", max: 2000, required: true, singleLine: false });
      const at = now();
      database.prepare("INSERT INTO comments (id, recipe_id, author, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(randomUUID(), row.id, me.person, body, at, at);
      return sendJson(response, 201, { recipe: fullView(row, me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/comments\/([^/]+)$/)) && (method === "PUT" || method === "DELETE")) {
      linked(me, "comment.write", pathname);
      const comment = database.prepare("SELECT * FROM comments WHERE id = ?").get(match[0]);
      if (!comment) throw new HttpError(404, "Comment not found.");
      if (comment.author !== me.person) forbid(me.identity, "comment.write", pathname, "You can only change your own comments.");
      if (method === "DELETE") {
        database.prepare("DELETE FROM comments WHERE id = ?").run(comment.id);
      } else {
        const body = text((await readJson(request)).body, { field: "The comment", max: 2000, required: true, singleLine: false });
        database.prepare("UPDATE comments SET body = ?, updated_at = ? WHERE id = ?").run(body, now(), comment.id);
      }
      return sendJson(response, 200, { recipe: fullView(recipeRow(comment.recipe_id), me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/cooked$/)) && method === "POST") {
      linked(me, "cooked.write", pathname);
      const row = recipeRow(match[0]);
      const payload = await readJson(request);
      const day = dayInput(payload.day);
      const note = text(payload.note, { field: "The note", max: 500, singleLine: false });
      database.prepare("INSERT INTO cooked (id, recipe_id, person, day, note, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(randomUUID(), row.id, me.person, day, note, now());
      return sendJson(response, 201, { recipe: fullView(row, me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/cooked\/([^/]+)$/)) && method === "DELETE") {
      linked(me, "cooked.write", pathname);
      const entry = database.prepare("SELECT * FROM cooked WHERE id = ?").get(match[0]);
      if (!entry) throw new HttpError(404, "Entry not found.");
      if (entry.person !== me.person) forbid(me.identity, "cooked.write", pathname, "You can only remove your own entries.");
      database.prepare("DELETE FROM cooked WHERE id = ?").run(entry.id);
      return sendJson(response, 200, { recipe: fullView(recipeRow(entry.recipe_id), me) });
    }

    // Lists: each person's own; another person's list answers like a missing one.
    if (method === "POST" && pathname === "/api/lists") {
      linked(me, "list.write", pathname);
      const name = nameInput((await readJson(request)).name, "a list name");
      withTransaction(database, () => {
        const { count } = database.prepare("SELECT COUNT(*) AS count FROM lists WHERE owner = ?").get(me.person);
        if (count >= MAX_LISTS) throw new HttpError(400, `At most ${MAX_LISTS} lists.`);
        if (database.prepare("SELECT 1 FROM lists WHERE owner = ? AND name = ?").get(me.person, name)) {
          throw new HttpError(409, "You already have a list with this name.");
        }
        database.prepare("INSERT INTO lists (id, owner, name, created_at) VALUES (?, ?, ?, ?)").run(randomUUID(), me.person, name, now());
      });
      return sendJson(response, 201, { lists: myLists(me.person) });
    }

    if ((match = routeMatch(pathname, /^\/api\/lists\/([^/]+)$/)) && (method === "PUT" || method === "DELETE")) {
      linked(me, "list.write", pathname);
      const list = ownList(me, match[0], pathname);
      if (method === "DELETE") {
        database.prepare("DELETE FROM lists WHERE id = ?").run(list.id);
      } else {
        const name = nameInput((await readJson(request)).name, "a list name");
        if (database.prepare("SELECT 1 FROM lists WHERE owner = ? AND name = ? AND id <> ?").get(me.person, name, list.id)) {
          throw new HttpError(409, "You already have a list with this name.");
        }
        database.prepare("UPDATE lists SET name = ? WHERE id = ?").run(name, list.id);
      }
      return sendJson(response, 200, { lists: myLists(me.person) });
    }

    if ((match = routeMatch(pathname, /^\/api\/lists\/([^/]+)\/recipes\/([^/]+)$/)) && (method === "PUT" || method === "DELETE")) {
      linked(me, "list.write", pathname);
      const list = ownList(me, match[0], pathname);
      const row = recipeRow(match[1]);
      if (method === "PUT") {
        database.prepare("INSERT OR IGNORE INTO list_recipes (list_id, recipe_id, added_at) VALUES (?, ?, ?)").run(list.id, row.id, now());
      } else {
        database.prepare("DELETE FROM list_recipes WHERE list_id = ? AND recipe_id = ?").run(list.id, row.id);
      }
      return sendJson(response, 200, { lists: myLists(me.person) });
    }

    // Photos: either person adds them to any recipe (optionally to one of their "made it" entries);
    // each changes or deletes only their own; either picks a recipe's cover.
    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/photos$/)) && method === "POST") {
      linked(me, "photo.write", pathname);
      const row = recipeRow(match[0]);
      const caption = text(url.searchParams.get("caption") ?? "", { field: "The caption", max: 200 });
      const cookedId = url.searchParams.get("cooked") || null;
      if (cookedId) {
        const entry = database.prepare("SELECT person, recipe_id FROM cooked WHERE id = ?").get(cookedId);
        if (!entry || entry.recipe_id !== row.id || entry.person !== me.person) throw new HttpError(400, "That \"made it\" entry is not yours.");
      }
      const bytes = await readPhoto(request);
      const id = randomUUID();
      withTransaction(database, () => {
        if (database.prepare("SELECT COUNT(*) AS count FROM photos WHERE recipe_id = ?").get(row.id).count >= MAX_PHOTOS_PER_RECIPE) {
          throw new HttpError(400, `At most ${MAX_PHOTOS_PER_RECIPE} photos per recipe.`);
        }
        if (database.prepare("SELECT COUNT(*) AS count FROM photos").get().count >= MAX_PHOTOS) throw new HttpError(400, "The photo storage is full.");
        // Written to a temporary name first, so a crash never leaves half a file under its id.
        const temporary = `${photoFile(id)}.part`;
        writeFileSync(temporary, bytes, { mode: 0o640 });
        renameSync(temporary, photoFile(id));
        database.prepare("INSERT INTO photos (id, recipe_id, person, cooked_id, caption, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(id, row.id, me.person, cookedId, caption, bytes.length, now());
        // The first photo of a recipe without a picture becomes its cover.
        if (!row.photo && !row.cover_photo) database.prepare("UPDATE recipes SET cover_photo = ? WHERE id = ?").run(id, row.id);
      });
      return sendJson(response, 201, { recipe: fullView(recipeRow(row.id), me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/photos\/([^/]+)$/)) && (method === "PUT" || method === "DELETE")) {
      linked(me, "photo.write", pathname);
      const photo = database.prepare("SELECT * FROM photos WHERE id = ?").get(match[0]);
      if (!photo) throw new HttpError(404, "Photo not found.");
      if (photo.person !== me.person) forbid(me.identity, "photo.write", pathname, "You can only change your own photos.");
      if (method === "DELETE") {
        withTransaction(database, () => {
          database.prepare("UPDATE recipes SET cover_photo = NULL WHERE cover_photo = ?").run(photo.id);
          database.prepare("DELETE FROM photos WHERE id = ?").run(photo.id);
        });
        removePhotoFiles([photo.id]);
      } else {
        const caption = text((await readJson(request)).caption, { field: "The caption", max: 200 });
        database.prepare("UPDATE photos SET caption = ? WHERE id = ?").run(caption, photo.id);
      }
      return sendJson(response, 200, { recipe: fullView(recipeRow(photo.recipe_id), me) });
    }

    if ((match = routeMatch(pathname, /^\/api\/recipes\/([^/]+)\/cover$/)) && method === "PUT") {
      linked(me, "photo.write", pathname);
      const row = recipeRow(match[0]);
      const { photo } = await readJson(request);
      if (photo !== null && !(typeof photo === "string" && database.prepare("SELECT 1 FROM photos WHERE id = ? AND recipe_id = ?").get(photo, row.id))) {
        throw new HttpError(400, "Choose one of this recipe's photos, or null for none.");
      }
      database.prepare("UPDATE recipes SET cover_photo = ? WHERE id = ?").run(photo, row.id);
      return sendJson(response, 200, { recipe: fullView(recipeRow(row.id), me) });
    }

    // Wine: the built-in list and the bottles either person added. Both read both people's stars
    // and notes; each writes their own. Recommendations for one person or both (wines.js).
    if (method === "GET" && pathname === "/api/wines") {
      const target = url.searchParams.get("for") ?? me.person ?? "both";
      if (!["user1", "user2", "both"].includes(target)) throw new HttpError(400, "for must be user1, user2 or both.");
      const people = target === "both" ? ["user1", "user2"] : [target];
      const wines = allWines();
      const rated = {};
      const notes = {};
      for (const row of database.prepare("SELECT wine_id, person, stars, note, tasted_on FROM wine_ratings").all()) {
        rated[row.wine_id] ??= { user1: null, user2: null };
        rated[row.wine_id][row.person] = row.stars;
        notes[row.wine_id] ??= { user1: null, user2: null };
        notes[row.wine_id][row.person] = { stars: row.stars, note: row.note, day: row.tasted_on };
      }
      const wished = {};
      for (const row of database.prepare("SELECT wine_id, person FROM wine_wishes").all()) (wished[row.wine_id] ??= []).push(row.person);
      const { surveys } = surveysByPerson();
      const noAlcohol = people.some((person) => surveys[person]?.drinks.alcohol === "no");
      return sendJson(response, 200, {
        styles: WINE_STYLES.map(([id, label, about]) => ({ id, label, about })),
        prices: PRICE_LABELS,
        wines: wines.map((item) => ({
          ...item,
          saq: saqSearch(item),
          ratings: notes[item.id] ?? { user1: null, user2: null },
          wish: { user1: Boolean(wished[item.id]?.includes("user1")), user2: Boolean(wished[item.id]?.includes("user2")) }
        })),
        recommendations: { for: target, noAlcohol, items: noAlcohol ? [] : recommendWines(wines, rated, wished, people) }
      });
    }

    if (method === "POST" && pathname === "/api/wines") {
      linked(me, "wine.add", pathname);
      const body = await readJson(request);
      const producer = text(body.producer, { field: "producer", max: 80, required: true });
      const name = text(body.name, { field: "name", max: 100, required: true });
      const country = text(body.country, { field: "country", max: 60 });
      const region = text(body.region, { field: "region", max: 60 });
      const grapes = (Array.isArray(body.grapes) ? body.grapes : String(body.grapes ?? "").split(","))
        .map((grape) => text(grape, { field: "grapes", max: 40 })).filter(Boolean).slice(0, 8);
      if (!STYLE_IDS.includes(body.style)) throw new HttpError(400, `style must be one of ${STYLE_IDS.join(", ")}.`);
      const price = body.price ?? null;
      if (price !== null && ![1, 2, 3].includes(price)) throw new HttpError(400, "price must be 1, 2, 3 or null.");
      if (database.prepare("SELECT count(*) AS n FROM wines_added").get().n >= 500) throw new HttpError(400, "The wine list is full (500 added bottles).");
      const known = new Set(allWines().map((item) => item.id));
      const base = `my-${slugify(`${producer} ${name}`)}`;
      let id = base;
      for (let n = 2; known.has(id); n += 1) id = `${base}-${n}`;
      database.prepare(`INSERT INTO wines_added (id, producer, name, country, region, grapes, style, price, added_by, added_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, producer, name, country, region, JSON.stringify(grapes), body.style, price, me.person, now());
      return sendJson(response, 201, { id });
    }

    let wineMatch;
    if ((wineMatch = routeMatch(pathname, /^\/api\/wines\/([^/]+)\/rating$/)) && method === "PUT") {
      linked(me, "wine.rate", pathname);
      const item = wineOf(wineMatch[0]);
      const body = await readJson(request);
      const stars = body.stars ?? null;
      if (stars !== null && !(Number.isInteger(stars) && stars >= 1 && stars <= 5)) throw new HttpError(400, "A rating is 1 to 5 stars, or null.");
      const note = text(body.note, { field: "note", max: 600, singleLine: false });
      const day = body.day ?? null;
      if (day !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)))) throw new HttpError(400, "day must be YYYY-MM-DD.");
      if (stars === null && !note) {
        database.prepare("DELETE FROM wine_ratings WHERE wine_id = ? AND person = ?").run(item.id, me.person);
      } else {
        database.prepare(`INSERT INTO wine_ratings (wine_id, person, stars, note, tasted_on, updated_at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (wine_id, person) DO UPDATE SET stars = excluded.stars, note = excluded.note, tasted_on = excluded.tasted_on,
          updated_at = excluded.updated_at`).run(item.id, me.person, stars, note, day, now());
        // Tasted: no longer one to try.
        if (stars !== null) database.prepare("DELETE FROM wine_wishes WHERE wine_id = ? AND person = ?").run(item.id, me.person);
      }
      return sendJson(response, 200, { ok: true });
    }

    if ((wineMatch = routeMatch(pathname, /^\/api\/wines\/([^/]+)\/wish$/)) && method === "PUT") {
      linked(me, "wine.wish", pathname);
      const item = wineOf(wineMatch[0]);
      const { wish } = await readJson(request);
      if (typeof wish !== "boolean") throw new HttpError(400, "wish must be true or false.");
      if (wish) database.prepare("INSERT OR IGNORE INTO wine_wishes (wine_id, person, created_at) VALUES (?, ?, ?)").run(item.id, me.person, now());
      else database.prepare("DELETE FROM wine_wishes WHERE wine_id = ? AND person = ?").run(item.id, me.person);
      return sendJson(response, 200, { wish });
    }

    if ((wineMatch = routeMatch(pathname, /^\/api\/wines\/([^/]+)$/)) && method === "DELETE") {
      linked(me, "wine.delete", pathname);
      const row = database.prepare("SELECT id, added_by FROM wines_added WHERE id = ?").get(wineMatch[0]);
      if (!row) throw new HttpError(404, "Only a bottle added in the app can be removed.");
      if (row.added_by !== me.person) forbid(me.identity, "wine.delete", pathname, "Only the person who added a bottle can remove it.");
      database.prepare("DELETE FROM wine_ratings WHERE wine_id = ?").run(row.id);
      database.prepare("DELETE FROM wine_wishes WHERE wine_id = ?").run(row.id);
      database.prepare("DELETE FROM wines_added WHERE id = ?").run(row.id);
      return sendJson(response, 200, { ok: true });
    }

    // The fridge and the cupboard: one shared list; either person adds and removes, anybody reads.
    // GET also gives the recipes they make (fridge.js): ready, or missing one or two ingredients.
    if (method === "GET" && pathname === "/api/fridge") {
      const drinks = url.searchParams.get("drinks") === "1";
      const items = database.prepare("SELECT id, kind, name, use_by, added_by, added_at FROM fridge_items ORDER BY name").all();
      const view = (row) => ({ id: row.id, name: row.name, useBy: row.use_by, addedBy: row.added_by, addedAt: row.added_at });
      const rows = database.prepare("SELECT id, course, ingredients FROM recipes WHERE retired = 0").all()
        .map((row) => ({ id: row.id, course: row.course, ingredients: parse(row.ingredients) }));
      const fridge = items.filter((row) => row.kind === "fridge");
      const matches = fridgeMatches(rows.filter((row) => drinks || row.course !== "drink"),
        fridge.map((row) => ({ name: row.name, useBy: row.use_by })),
        items.filter((row) => row.kind === "cupboard").map((row) => row.name), localDay(clock()));
      return sendJson(response, 200, {
        fridge: fridge.map(view),
        cupboard: items.filter((row) => row.kind === "cupboard").map(view),
        known: commonIngredients(rows),
        matches
      });
    }

    if (method === "POST" && pathname === "/api/fridge") {
      linked(me, "fridge.write", pathname);
      const body = await readJson(request);
      const kind = body.kind ?? "fridge";
      if (!["fridge", "cupboard"].includes(kind)) throw new HttpError(400, "kind must be fridge or cupboard.");
      const name = itemName(body.name);
      if (!name || name.length > 60) throw new HttpError(400, "Name an ingredient (60 characters at most).");
      const useBy = body.useBy ?? null;
      if (useBy !== null && (kind !== "fridge" || !/^\d{4}-\d{2}-\d{2}$/.test(useBy) || Number.isNaN(Date.parse(useBy)))) {
        throw new HttpError(400, "useBy must be a day (YYYY-MM-DD), for the fridge only.");
      }
      if (database.prepare("SELECT count(*) AS n FROM fridge_items").get().n >= 300) throw new HttpError(400, "The lists are full (300 items).");
      database.prepare(`INSERT INTO fridge_items (id, kind, name, use_by, added_by, added_at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (kind, name) DO UPDATE SET use_by = excluded.use_by`).run(randomUUID(), kind, name, useBy, me.person, now());
      return sendJson(response, 201, { ok: true });
    }

    if (method === "DELETE" && pathname === "/api/fridge") {
      linked(me, "fridge.write", pathname);
      database.prepare("DELETE FROM fridge_items WHERE kind = 'fridge'").run();
      return sendJson(response, 200, { ok: true });
    }

    const fridgeItem = routeMatch(pathname, /^\/api\/fridge\/([^/]+)$/);
    if (fridgeItem && method === "DELETE") {
      linked(me, "fridge.write", pathname);
      if (!database.prepare("DELETE FROM fridge_items WHERE id = ?").run(fridgeItem[0]).changes) throw new HttpError(404, "Not in the lists.");
      return sendJson(response, 200, { ok: true });
    }

    // Ingredients to discover, by kind, each with the recipes that use it (most used first).
    if (method === "GET" && pathname === "/api/ingredients") {
      const rows = database.prepare("SELECT id, search FROM recipes WHERE retired = 0 ORDER BY title COLLATE NOCASE").all();
      return sendJson(response, 200, {
        kinds: INGREDIENT_KINDS.map(([id, label]) => ({ id, label })),
        ingredients: INGREDIENTS.map((entry) => {
          const pattern = ingredientPattern(entry);
          return { name: entry.name, kind: entry.kind, cut: entry.cut ?? null, about: entry.about, tip: entry.tip,
            term: entry.words[0] ?? entry.terms[0], recipes: rows.filter((row) => pattern.test(row.search)).map((row) => row.id) };
        })
      });
    }

    if (method === "GET" && pathname === "/api/today") {
      return sendJson(response, 200, todayPicks());
    }

    // The survey: both people read both (it steers suggestions and what gets added); each
    // answers only their own. A certificate not linked to a person sees neither.
    if (pathname === "/api/survey" && (method === "GET" || method === "PUT")) {
      linked(me, method === "GET" ? "survey.read" : "survey.write", pathname);
      if (method === "PUT") {
        const answers = surveyInput(await readJson(request));
        database.prepare(`INSERT INTO surveys (person, answers, updated_at) VALUES (?, ?, ?)
          ON CONFLICT (person) DO UPDATE SET answers = excluded.answers, updated_at = excluded.updated_at`)
          .run(me.person, JSON.stringify(answers), now());
      }
      const { surveys, updated } = surveysByPerson();
      return sendJson(response, 200, {
        surveys,
        updated,
        options: { cuisines: CUISINE_CHOICES, techniques: TECHNIQUE_CHOICES, diets: DIET_CHOICES, drinkTypes: DRINK_TYPES, courses: COURSES }
      });
    }

    if (method === "GET" && pathname === "/api/suggestions") {
      const target = url.searchParams.get("for") ?? me.person ?? "both";
      if (!["user1", "user2", "both"].includes(target)) throw new HttpError(400, "for must be user1, user2 or both.");
      return sendJson(response, 200, { for: target, sections: suggestions(target, suggestionContext(me)) });
    }

    if (method === "POST" && pathname === "/api/sync") {
      if (me.identity.role !== "admin") forbid(me.identity, "content.sync", pathname, "Only the admin can start a sync.");
      await content.sync();
      return sendJson(response, 200, { sync: syncView(me) });
    }

    return sendJson(response, 404, { error: "Not found." });
  }

  // A recipe's photo from the content repository. Behind Traefik's client-certificate check like
  // every path; the URL carries the photo's hash, so it is cached for good.
  function sendPhoto(response, id, request) {
    const row = database.prepare("SELECT photo, repo_hash FROM recipes WHERE id = ?").get(id);
    const found = row && content.photoPath(row.photo);
    if (!found) return sendJson(response, 404, { error: "Not found." });
    const [path, type] = found;
    const etag = `"${row.repo_hash.slice(0, 27)}"`;
    const headers = {
      "Content-Type": type,
      "Cache-Control": "private, max-age=31536000, immutable",
      ...SECURITY_HEADERS,
      "ETag": etag
    };
    if (request.headers["if-none-match"] === etag) {
      response.writeHead(304, headers);
      return response.end();
    }
    headers["Content-Length"] = statSync(path).size;
    response.writeHead(200, headers);
    createReadStream(path).pipe(response);
  }

  // An uploaded photo. Its id never changes content, so it is cached for good.
  function sendUpload(response, id, request) {
    if (!PHOTO_ID.test(id) || !database.prepare("SELECT 1 FROM photos WHERE id = ?").get(id)) return sendJson(response, 404, { error: "Not found." });
    const headers = { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", ...SECURITY_HEADERS, "ETag": `"${id}"` };
    if (request.headers["if-none-match"] === `"${id}"`) {
      response.writeHead(304, headers);
      return response.end();
    }
    let size;
    try {
      size = statSync(photoFile(id)).size;
    } catch {
      return sendJson(response, 404, { error: "Not found." });
    }
    headers["Content-Length"] = size;
    response.writeHead(200, headers);
    createReadStream(photoFile(id)).pipe(response);
  }

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      const { pathname } = url;
      if (request.method === "GET" && pathname === "/healthz") {
        database.prepare("SELECT 1").get();
        return sendJson(response, 200, { status: "ok" });
      }
      if (request.method === "GET" && pathname === "/metrics" && !separateMetrics) {
        return sendMetrics(response, server);
      }
      if (request.method === "GET" && sendStatic(response, pathname, request)) {
        return;
      }
      const upload = pathname.match(/^\/uploads\/([0-9a-f-]{36})\.jpg$/);
      if (upload && request.method === "GET") {
        return sendUpload(response, upload[1], request);
      }
      const photo = routeMatch(pathname, /^\/photos\/([^/]+)$/);
      if (photo && request.method === "GET") {
        return sendPhoto(response, photo[0], request);
      }
      // Unknown paths answer 404 without asking for a certificate.
      if (!pathname.startsWith("/api/")) {
        return sendJson(response, 404, { error: "Not found." });
      }
      return await handleApi(request, response, url);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (status >= 500) {
        logError("request_failed", error, request);
      }
      return sendJson(response, status, { error: status === 500 ? "Internal server error." : error.message });
    }
  });

  server.database = database;
  server.dbPath = dbPath;
  server.content = content;
  server.on("close", () => {
    content.stop();
    database.close();
  });
  return server;
}
