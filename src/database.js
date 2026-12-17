import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { DEFAULT_STAPLES } from "./fridge.js";

export function defaultDatabasePath() {
  return process.env.DB_PATH || join(process.cwd(), "data", "recipes.sqlite");
}

// The two people of the household. PEOPLE in the environment links their certificates to them.
export const PEOPLE = ["user1", "user2"];

export function createDatabase(dbPath = defaultDatabasePath()) {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  }
  const database = new DatabaseSync(dbPath);
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;

    -- The names shown for user1 and user2, chosen in the app (no real names in the code).
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY CHECK (id IN ('user1', 'user2')),
      name TEXT NOT NULL
    ) STRICT;
    INSERT OR IGNORE INTO people (id, name) VALUES ('user1', 'User 1'), ('user2', 'User 2');

    -- One recipe. origin 'repo': from the content repository (content.js), kept up to date by
    -- each sync until somebody changes it here (edited_at), after which the app's copy wins.
    -- origin 'app': written in the app. retired: gone from the repository; hidden, but its
    -- ratings, comments and history stay. The lists (cuisines, ingredients, ...) are JSON.
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      origin TEXT NOT NULL CHECK (origin IN ('repo', 'app')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      course TEXT NOT NULL,
      cuisines TEXT NOT NULL DEFAULT '[]',
      difficulty TEXT NOT NULL,
      techniques TEXT NOT NULL DEFAULT '[]',
      diets TEXT NOT NULL DEFAULT '[]',
      servings INTEGER,
      servings_label TEXT NOT NULL DEFAULT '',
      prep_minutes INTEGER,
      cook_minutes INTEGER,
      total_minutes INTEGER,
      ingredients TEXT NOT NULL,
      steps TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      source_name TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      pairing TEXT NOT NULL DEFAULT '',
      drink_type TEXT NOT NULL DEFAULT '',
      alcoholic INTEGER CHECK (alcoholic IS NULL OR alcoholic IN (0, 1)),
      glass TEXT NOT NULL DEFAULT '',
      garnish TEXT NOT NULL DEFAULT '',
      photo TEXT NOT NULL DEFAULT '',
      cover_photo TEXT,
      search TEXT NOT NULL DEFAULT '',
      repo_hash TEXT NOT NULL DEFAULT '',
      created_by TEXT CHECK (created_by IS NULL OR created_by IN ('user1', 'user2')),
      edited_by TEXT CHECK (edited_by IS NULL OR edited_by IN ('user1', 'user2')),
      edited_at TEXT,
      retired INTEGER NOT NULL DEFAULT 0 CHECK (retired IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;

    -- Stars from 1 to 5, one per person; both people see both.
    CREATE TABLE IF NOT EXISTS ratings (
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (recipe_id, person)
    ) STRICT, WITHOUT ROWID;

    -- Favorites and lists are each person's own: nobody else sees them.
    CREATE TABLE IF NOT EXISTS favorites (
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      created_at TEXT NOT NULL,
      PRIMARY KEY (person, recipe_id)
    ) STRICT, WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS lists (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL CHECK (owner IN ('user1', 'user2')),
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
      created_at TEXT NOT NULL,
      UNIQUE (owner, name)
    ) STRICT;

    CREATE TABLE IF NOT EXISTS list_recipes (
      list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL,
      PRIMARY KEY (list_id, recipe_id)
    ) STRICT, WITHOUT ROWID;

    -- Comments: tweaks, ideas, what went wrong. Both read them; each changes only their own.
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      author TEXT NOT NULL CHECK (author IN ('user1', 'user2')),
      body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;

    -- "I made this": the day, who, and an optional note.
    CREATE TABLE IF NOT EXISTS cooked (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      day TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 500),
      created_at TEXT NOT NULL
    ) STRICT;

    -- Each person's tastes (suggest.js): cuisines loved or to discover, techniques to learn, time,
    -- ingredients to avoid... Both read both (they steer what is added); each changes their own.
    CREATE TABLE IF NOT EXISTS surveys (
      person TEXT PRIMARY KEY CHECK (person IN ('user1', 'user2')),
      answers TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;

    -- The recipe, drink and ingredient of each day, chosen once (the first visit of the day) so
    -- a sync during the day does not change them, and recent picks are not repeated.
    CREATE TABLE IF NOT EXISTS daily_picks (
      day TEXT PRIMARY KEY,
      recipe_id TEXT,
      drink_id TEXT,
      ingredient TEXT NOT NULL
    ) STRICT;

    -- Photos taken while cooking, uploaded in the app (files in PHOTOS_DIR/<id>.jpg, resized and
    -- stripped of their metadata by the browser). Either person may pick one as a recipe's cover
    -- (recipes.cover_photo); each deletes only their own.
    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      cooked_id TEXT REFERENCES cooked(id) ON DELETE SET NULL,
      caption TEXT NOT NULL DEFAULT '' CHECK (length(caption) <= 200),
      bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS photos_recipe_idx ON photos(recipe_id, created_at);

    -- Small flags of the app itself (cupboard_seeded...).
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    ) STRICT;

    -- What is in the fridge, and the staples always in the cupboard (fridge.js): one shared list
    -- for the household, written by either person. use_by is a day (YYYY-MM-DD) or null.
    CREATE TABLE IF NOT EXISTS fridge_items (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('fridge', 'cupboard')),
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
      use_by TEXT,
      added_by TEXT NOT NULL CHECK (added_by IN ('user1', 'user2', 'app')),
      added_at TEXT NOT NULL,
      UNIQUE (kind, name)
    ) STRICT;

    -- The Wine section (wines.js): bottles added by either person next to the built-in list,
    -- each person's stars and tasting note (both read both), and who wants to try which.
    CREATE TABLE IF NOT EXISTS wines_added (
      id TEXT PRIMARY KEY,
      producer TEXT NOT NULL CHECK (length(producer) BETWEEN 1 AND 80),
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
      country TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      grapes TEXT NOT NULL DEFAULT '[]',
      style TEXT NOT NULL,
      price INTEGER CHECK (price BETWEEN 1 AND 3),
      added_by TEXT NOT NULL CHECK (added_by IN ('user1', 'user2')),
      added_at TEXT NOT NULL
    ) STRICT;

    CREATE TABLE IF NOT EXISTS wine_ratings (
      wine_id TEXT NOT NULL,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      stars INTEGER CHECK (stars BETWEEN 1 AND 5),
      note TEXT NOT NULL DEFAULT '',
      tasted_on TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (wine_id, person)
    ) STRICT, WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS wine_wishes (
      wine_id TEXT NOT NULL,
      person TEXT NOT NULL CHECK (person IN ('user1', 'user2')),
      created_at TEXT NOT NULL,
      PRIMARY KEY (wine_id, person)
    ) STRICT, WITHOUT ROWID;

    CREATE INDEX IF NOT EXISTS comments_recipe_idx ON comments(recipe_id, created_at);
    CREATE INDEX IF NOT EXISTS cooked_recipe_idx ON cooked(recipe_id, day);
    CREATE INDEX IF NOT EXISTS list_recipes_recipe_idx ON list_recipes(recipe_id);
  `);
  // The cupboard starts with the usual staples, once (removing them later is kept).
  const seeded = database.prepare("SELECT value FROM app_state WHERE key = 'cupboard_seeded'").get();
  if (!seeded) {
    const insert = database.prepare("INSERT OR IGNORE INTO fridge_items (id, kind, name, use_by, added_by, added_at) VALUES (?, 'cupboard', ?, NULL, 'app', ?)");
    for (const name of DEFAULT_STAPLES) insert.run(randomUUID(), name, new Date().toISOString());
    database.prepare("INSERT INTO app_state (key, value) VALUES ('cupboard_seeded', '1')").run();
  }
  return database;
}

export function listPeople(database) {
  return database.prepare("SELECT id, name FROM people ORDER BY id").all();
}

export function renamePerson(database, id, name) {
  database.prepare("UPDATE people SET name = ? WHERE id = ?").run(name, id);
}
