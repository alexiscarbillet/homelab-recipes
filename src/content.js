// The recipe collection from the private content repository (homelab-recipes-content), as in
// homelab-writing: every SYNC_INTERVAL_SECONDS (15 minutes) the repository is fetched (shallow,
// one branch); when its commit changes, recipes/<id>/recipe.json are imported (importRecipes).
//
// Import rules: a new folder adds a recipe; a changed file updates it, unless somebody changed
// the recipe in the app (edited_at), whose copy then wins; a folder that is gone retires the
// recipe (hidden, its ratings and comments kept). One broken file is skipped and reported (metric
// homelab_recipes_content_invalid, log), never the whole import.
//
// The repository is private: CONTENT_SSH_KEY holds a read-only deploy key (homelab-gitops
// SealedSecret), written to WORK_DIR/.ssh with mode 0600. Only github.com's published ed25519 host
// key is trusted (KNOWN_HOSTS overrides it, for tests).

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { ID_PATTERN, normalizeRecipe, searchText } from "./recipe.js";

const run = promisify(execFile);

// https://api.github.com/meta ssh_keys (checked 2026-12-10).
export const GITHUB_KNOWN_HOSTS =
  "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl\n";

const BRANCH = /^[A-Za-z0-9._/-]{1,100}$/;
const COMMIT = /^[0-9a-f]{40,64}$/;
const MAX_RECIPE_BYTES = 256 * 1024;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const PHOTO_TYPES = new Map([
  ["jpg", "image/jpeg"], ["jpeg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"]
]);

function log(level, event, fields = {}) {
  const line = JSON.stringify({ level, event, ...fields });
  if (level === "error" || level === "warn") console.error(line); else console.log(line);
}

// The values a recipe row stores, from a normalized recipe.
export function recipeColumns(recipe) {
  return {
    title: recipe.title,
    summary: recipe.summary,
    course: recipe.course,
    cuisines: JSON.stringify(recipe.cuisines),
    difficulty: recipe.difficulty,
    techniques: JSON.stringify(recipe.techniques),
    diets: JSON.stringify(recipe.diets),
    servings: recipe.servings,
    servings_label: recipe.servingsLabel,
    prep_minutes: recipe.prepMinutes,
    cook_minutes: recipe.cookMinutes,
    total_minutes: recipe.totalMinutes,
    ingredients: JSON.stringify(recipe.ingredients),
    steps: JSON.stringify(recipe.steps),
    notes: recipe.notes,
    source_name: recipe.sourceName,
    source_url: recipe.sourceUrl,
    pairing: recipe.pairing,
    drink_type: recipe.drinkType,
    alcoholic: recipe.alcoholic === null ? null : Number(recipe.alcoholic),
    glass: recipe.glass,
    garnish: recipe.garnish,
    search: searchText(recipe)
  };
}

function readRecipeFolder(recipesDir, id) {
  const folder = join(recipesDir, id);
  const file = join(folder, "recipe.json");
  if (!existsSync(file)) throw new Error("recipe.json is missing");
  const bytes = readFileSync(file);
  if (bytes.length > MAX_RECIPE_BYTES) throw new Error("recipe.json is larger than 256 KiB");
  let parsed;
  try {
    parsed = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    throw new Error(`recipe.json is not valid JSON: ${error.message}`);
  }
  const recipe = normalizeRecipe(parsed, { id });
  const hash = createHash("sha256").update(bytes);
  let photo = "";
  const photos = readdirSync(folder).filter((name) => /^photo\.[a-z]+$/.test(name) && PHOTO_TYPES.has(name.slice(6)));
  if (photos.length > 1) throw new Error("more than one photo.*");
  if (photos.length === 1) {
    const path = join(folder, photos[0]);
    const stat = statSync(path);
    if (!stat.isFile() || stat.size > MAX_PHOTO_BYTES) throw new Error(`${photos[0]} must be a file of 3 MiB at most`);
    hash.update(photos[0]).update(readFileSync(path));
    photo = `${id}/${photos[0]}`;
  }
  return { recipe, photo, hash: hash.digest("hex") };
}

// Imports recipes/<id>/ folders into the database. Returns what changed and the broken files.
export function importRecipes(database, recipesDir, { clock = () => new Date() } = {}) {
  const result = { added: 0, updated: 0, kept: 0, retired: 0, invalid: [] };
  // No recipes/ folder is an error, never "every recipe is gone": that would retire them all.
  if (!existsSync(recipesDir)) throw new Error("the repository has no recipes/ folder");
  const ids = readdirSync(recipesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const seen = new Set();
  const at = clock().toISOString();
  const select = database.prepare("SELECT origin, repo_hash, edited_at, retired FROM recipes WHERE id = ?");
  database.exec("BEGIN");
  try {
    for (const id of ids) {
      if (id.startsWith(".")) continue;
      if (!ID_PATTERN.test(id)) {
        result.invalid.push({ id, error: "the folder name must be lowercase letters, digits and dashes" });
        continue;
      }
      let entry;
      try {
        entry = readRecipeFolder(recipesDir, id);
      } catch (error) {
        result.invalid.push({ id, error: error.message });
        continue;
      }
      seen.add(id);
      const row = select.get(id);
      if (row && row.origin !== "repo") {
        result.invalid.push({ id, error: "a recipe written in the app already has this id" });
        continue;
      }
      const columns = { ...recipeColumns(entry.recipe), photo: entry.photo, repo_hash: entry.hash };
      if (!row) {
        const names = Object.keys(columns);
        database.prepare(`INSERT INTO recipes (id, origin, ${names.join(", ")}, created_at, updated_at)
          VALUES (?, 'repo', ${names.map(() => "?").join(", ")}, ?, ?)`).run(id, ...Object.values(columns), at, at);
        result.added += 1;
      } else if (row.edited_at) {
        // Changed in the app: its copy wins. Only bring it back if it had been retired.
        if (row.retired) database.prepare("UPDATE recipes SET retired = 0 WHERE id = ?").run(id);
        result.kept += 1;
      } else if (row.repo_hash !== entry.hash || row.retired) {
        const names = Object.keys(columns);
        database.prepare(`UPDATE recipes SET ${names.map((name) => `${name} = ?`).join(", ")}, retired = 0, updated_at = ?
          WHERE id = ?`).run(...Object.values(columns), at, id);
        result.updated += 1;
      }
    }
    for (const { id } of database.prepare("SELECT id FROM recipes WHERE origin = 'repo' AND retired = 0").all()) {
      if (!seen.has(id) && !result.invalid.some((entry) => entry.id === id)) {
        database.prepare("UPDATE recipes SET retired = 1, updated_at = ? WHERE id = ?").run(at, id);
        result.retired += 1;
      }
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
  return result;
}

export function createContent(database, {
  repo = process.env.CONTENT_REPO ?? "",
  branch = process.env.CONTENT_BRANCH ?? "main",
  workDir = process.env.WORK_DIR ?? "/work",
  sshKey = process.env.CONTENT_SSH_KEY ?? "",
  knownHosts = process.env.KNOWN_HOSTS ?? GITHUB_KNOWN_HOSTS,
  git = process.env.GIT_BIN ?? "git",
  timeoutMs = 120_000,
  clock = () => new Date()
} = {}) {
  if (!BRANCH.test(branch) || branch.startsWith("-")) {
    throw new Error(`invalid CONTENT_BRANCH: ${branch}`);
  }
  const contentDir = join(workDir, "content");
  const recipesDir = join(contentDir, "recipes");
  const state = {
    commit: null,
    lastSyncAt: 0,
    lastSuccessAt: 0,
    error: repo ? null : "CONTENT_REPO is not set",
    invalid: [],
    syncs: { success: 0, failure: 0 },
    lastImport: null
  };
  let running = null;
  let timer = null;

  async function gitEnv() {
    const env = { ...process.env, HOME: workDir, GIT_TERMINAL_PROMPT: "0" };
    if (!sshKey) return env;
    const sshDir = join(workDir, ".ssh");
    await mkdir(sshDir, { recursive: true, mode: 0o700 });
    const keyPath = join(sshDir, "id_ed25519");
    const hostsPath = join(sshDir, "known_hosts");
    // The Secret's value may lack the final newline, which ssh requires.
    await writeFile(keyPath, sshKey.endsWith("\n") ? sshKey : `${sshKey}\n`, { mode: 0o600 });
    await writeFile(hostsPath, knownHosts, { mode: 0o600 });
    env.GIT_SSH_COMMAND = `ssh -i ${keyPath} -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=${hostsPath} -o BatchMode=yes`;
    return env;
  }

  function runImport(commit = state.commit) {
    const result = importRecipes(database, recipesDir, { clock });
    state.invalid = result.invalid;
    state.lastImport = result;
    for (const { id, error } of result.invalid) log("warn", "recipe_invalid", { id, error });
    log("info", "recipes_imported", { commit, added: result.added, updated: result.updated, kept: result.kept, retired: result.retired, invalid: result.invalid.length });
    return result;
  }

  // force: import again even if the commit is the same (a recipe was reset to the repo version).
  async function sync({ force = false } = {}) {
    if (!repo) return state;
    state.lastSyncAt = Date.now();
    const env = await gitEnv();
    const opts = { env, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 };
    try {
      if (!existsSync(join(contentDir, ".git"))) {
        await rm(contentDir, { recursive: true, force: true });
        await run(git, ["clone", "--quiet", "--depth", "1", "--single-branch", "--branch", branch, "--", repo, contentDir], opts);
      } else {
        await run(git, ["-C", contentDir, "fetch", "--quiet", "--depth", "1", "origin", branch], opts);
        await run(git, ["-C", contentDir, "reset", "--quiet", "--hard", "FETCH_HEAD"], opts);
      }
      const { stdout } = await run(git, ["-C", contentDir, "rev-parse", "HEAD"], opts);
      const commit = stdout.trim();
      if (!COMMIT.test(commit)) throw new Error(`unexpected commit id: ${commit.slice(0, 80)}`);
      // The commit is only recorded once its import worked, so a failed import is tried again.
      if (commit !== state.commit || force) {
        runImport(commit);
        state.commit = commit;
      }
      state.syncs.success += 1;
      state.error = null;
      state.lastSuccessAt = Date.now();
    } catch (error) {
      state.syncs.failure += 1;
      // git's stderr may echo the repository URL, never the key; keep it short.
      state.error = String(error.stderr || error.message).trim().slice(-500);
      log("error", "recipes_sync_failed", { error: state.error });
    }
    return state;
  }

  // One sync at a time: a slow fetch is not stacked by the timer.
  function syncOnce(options) {
    if (!running) running = sync(options).finally(() => { running = null; });
    return running;
  }

  function start(intervalMs = Number.parseInt(process.env.SYNC_INTERVAL_SECONDS ?? "900", 10) * 1000) {
    syncOnce();
    timer = setInterval(syncOnce, Math.max(intervalMs, 10_000));
    timer.unref();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  // The photo of a repository recipe: [path, content type] or null.
  function photoPath(photo) {
    if (!photo || !/^[a-z0-9-]+\/photo\.[a-z]+$/.test(photo)) return null;
    const type = PHOTO_TYPES.get(photo.slice(photo.lastIndexOf(".") + 1));
    const path = join(recipesDir, photo);
    return type && existsSync(path) ? [path, type] : null;
  }

  function metrics() {
    const sec = (ms) => (ms / 1000).toFixed(3);
    return [
      "# HELP homelab_recipes_content_last_success_timestamp_seconds When the content repository was last fetched without an error (0: never).",
      "# TYPE homelab_recipes_content_last_success_timestamp_seconds gauge",
      `homelab_recipes_content_last_success_timestamp_seconds ${sec(state.lastSuccessAt)}`,
      "# HELP homelab_recipes_content_syncs_total Fetches of the content repository, by result.",
      "# TYPE homelab_recipes_content_syncs_total counter",
      `homelab_recipes_content_syncs_total{result="success"} ${state.syncs.success}`,
      `homelab_recipes_content_syncs_total{result="failure"} ${state.syncs.failure}`,
      "# HELP homelab_recipes_content_invalid Recipe folders of the last import that could not be read (see the log event recipe_invalid).",
      "# TYPE homelab_recipes_content_invalid gauge",
      `homelab_recipes_content_invalid ${state.invalid.length}`,
      "# HELP homelab_recipes_content_configured Whether CONTENT_REPO is set.",
      "# TYPE homelab_recipes_content_configured gauge",
      `homelab_recipes_content_configured ${repo ? 1 : 0}`,
      ""
    ].join("\n");
  }

  return { state, sync: syncOnce, start, stop, metrics, photoPath, runImport, recipesDir };
}
