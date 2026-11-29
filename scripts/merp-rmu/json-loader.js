/** Session cache of shipped MERP-ui JSON only. Never caches Foundry documents,
 * world data or localized results. Concurrent reads share a single fetch.
 * Callers get independent mutable copies unless explicitly requesting a frozen
 * read-only catalogue. Refresh and errors cannot reinsert obsolete promises.
 */
const PREFIX = 'modules/merp-ui/';
const cache = new Map();
let hits = 0, misses = 0;
function modulePath(path) {
  if (typeof path !== 'string') throw new TypeError('Invalid MERP-ui JSON path');
  const relative = path.startsWith(PREFIX) ? path.slice(PREFIX.length) : path;
  if (!/^(?:assets|data|source|translations|lang)\/[\w./-]+\.json$/.test(relative) ||
      relative.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Invalid MERP-ui JSON path: ${path}`);
  }
  return PREFIX + relative;
}
export function moduleJsonRoute(path) {
  const local = modulePath(path);
  return globalThis.foundry?.utils?.getRoute?.(local) ?? local;
}
function freezeJson(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeJson(child);
    Object.freeze(value);
  }
  return value;
}
async function readJson(path) {
  const response = await fetch(moduleJsonRoute(path), { cache: 'no-store', credentials: 'same-origin' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return freezeJson(await response.json());
}
export async function loadModuleJson(path, { readOnly = false, refresh = false, uncached = false } = {}) {
  const key = modulePath(path);
  let pending;
  if (uncached) {
    pending = readJson(key);
  } else {
    pending = !refresh && cache.get(key);
    if (pending) hits++;
    else {
      misses++;
      pending = readJson(key).catch(error => {
        if (cache.get(key) === pending) cache.delete(key);
        throw error;
      });
      cache.set(key, pending);
    }
  }
  const data = await pending;
  return readOnly ? data : structuredClone(data);
}
/** Mutable working copy of the historical consolidated MERP-RMU catalogue. */
export async function loadMerpRmuData() {
  return loadModuleJson("data/merp-rmu/khazad.json");
}

export function invalidateModuleJson(path = null) {
  if (path === null) cache.clear();
  else cache.delete(modulePath(path));
}
export function moduleJsonCacheStats() {
  return { hits, misses, cachedFiles: cache.size };
}
