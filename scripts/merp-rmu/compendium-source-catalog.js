/** Lossless, build-generated source recipes for the seven remaining packs.
 * A recipe contains only literals and references to exact JSON fragments.
 * No dependency on the current (possibly stale) Foundry pack; no eval or
 * mutation of runtime catalogues. Each returned source is independent.
 */
const BASE = 'data/merp-rmu/';
const PACKS = new Set([
  'merp-rmu-races', 'merp-rmu-cultures', 'merp-rmu-professions',
  'merp-rmu-skills', 'merp-rmu-spell-lists', 'merp-rmu-talents-flaws', 'merp-rmu-rules'
]);
const DATASETS = new Set([
  'khazad.json', 'languages-v1.json', 'herbs-v1.json', 'talents-flaws-v2.json',
  'non-rmu-spell-lists.json', 'honnin-priest-beta-v1.json',
  'special-power-skills.json', 'introduction-v1.json', 'profession-descriptions.json'
]);
const own = (obj, key) => obj != null && Object.hasOwn(obj, key);
const clone = value => foundry.utils.deepClone(value);

export function compactSourceCatalogPath(pack) {
  if (!PACKS.has(pack)) throw Error(`Unknown compact source pack: ${pack}`);
  return `${BASE}compendium-sources/${pack}.json`;
}

export function isConsolidatedSourcePath(path) {
  if (typeof path !== 'string' || !path.startsWith(BASE)) return false;
  const relative = path.slice(BASE.length);
  return DATASETS.has(relative) || [...PACKS].some(pack => relative === `compendium-sources/${pack}.json`);
}

export async function decodeCompendiumSource(catalog, pack, key, loadJson) {
  if (!PACKS.has(pack) || catalog?.schemaVersion !== 1 || catalog.pack !== pack ||
      !Array.isArray(catalog.values) || !Array.isArray(catalog.datasets) ||
      !own(catalog.sources, key) || catalog.datasets.some(name => !DATASETS.has(name))) {
    throw Error(`Invalid compact source catalog: ${pack}/${key}`);
  }
  // One fetch per referenced catalogue, coalesced by the session loader.
  const datasets = new Map();
  const memo = new Map();
  const visiting = new Set();
  async function decode(value) {
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) {
      const items = [];
      for (const item of value) items.push(await decode(item));
      return items;
    }
    if (own(value, '$merpData')) {
      const ref = value.$merpData;
      if (Object.keys(value).length !== 1 || !Array.isArray(ref) || !catalog.datasets.includes(ref[0])) {
        throw Error(`Invalid runtime data reference: ${key}`);
      }
      const [name, ...path] = ref;
      if (!datasets.has(name)) datasets.set(name, await loadJson(BASE + name));
      let current = datasets.get(name);
      for (const part of path) {
        if ((typeof part !== 'string' && !Number.isSafeInteger(part)) || !own(current, part)) {
          throw Error(`Missing runtime data fragment: ${name}/${path.join('/')}`);
        }
        current = current[part];
      }
      return clone(current);
    }
    if (own(value, '$merpValue')) {
      const i = value.$merpValue;
      if (Object.keys(value).length !== 1 || !Number.isSafeInteger(i) || i < 0 || i >= catalog.values.length || visiting.has(i)) {
        throw Error(`Invalid or circular source value: ${key}/${i}`);
      }
      if (!memo.has(i)) {
        visiting.add(i);
        try { memo.set(i, await decode(catalog.values[i])); }
        finally { visiting.delete(i); }
      }
      return clone(memo.get(i));
    }
    const entries = [];
    for (const [name, item] of Object.entries(value)) entries.push([name, await decode(item)]);
    return Object.fromEntries(entries);
  }
  const source = await decode(catalog.sources[key]);
  if (source?.key !== key || !source.document || !source.localizations) {
    throw Error(`Reconstructed source does not match: ${pack}/${key}`);
  }
  return source;
}

