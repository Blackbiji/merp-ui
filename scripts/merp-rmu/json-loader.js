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
// The ZIP can store identical long passages once per catalogue. Expand
// references in the same pass that freezes the parsed, private response.
function freezeJson(value, texts) {
  if (!value || typeof value !== 'object') return value;
  if (texts && Object.hasOwn(value, '$merpText')) {
    const index = value.$merpText;
    if (Object.keys(value).length !== 1 || !Number.isSafeInteger(index) ||
        index < 0 || index >= texts.length || typeof texts[index] !== 'string') {
      throw new Error('Invalid MERP-ui catalogue text reference');
    }
    return texts[index];
  }
  for (const key of Object.keys(value)) {
    const child = freezeJson(value[key], texts);
    if (child !== value[key]) value[key] = child;
  }
  return Object.freeze(value);
}
export function decodeModuleJson(json) {
  if (!json || !Object.hasOwn(json, '$merpTextsV1')) return freezeJson(json);
  if (!Array.isArray(json.$merpTextsV1) || !Object.hasOwn(json, 'data')) {
    throw new Error('Invalid MERP-ui catalogue');
  }
  return freezeJson(json.data, json.$merpTextsV1);
}
async function readJson(path) {
  const response = await fetch(moduleJsonRoute(path), { cache: 'no-store', credentials: 'same-origin' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return decodeModuleJson(await response.json());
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
/** World installers need a copy. Lookups can share the immutable catalogue. */
export function loadMerpRmuData({ readOnly = false } = {}) {
  return loadModuleJson('data/merp-rmu/khazad.json', { readOnly });
}

export function invalidateModuleJson(path = null) {
  if (path === null) cache.clear();
  else cache.delete(modulePath(path));
}
export function moduleJsonCacheStats() {
  return { hits, misses, cachedFiles: cache.size };
}
