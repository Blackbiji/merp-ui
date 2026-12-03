/** MERP-ui: compare plain persisted JSON without treating object key order
 * as a content change. Arrays remain ordered; null and absent are distinct.
 * No mutation of source documents or localizations. */
export function sameJsonValue(a, b) {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
      a.every((value, i) => sameJsonValue(value, b[i]));
  }
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && sameJsonValue(a[key], b[key]));
}

/** RMU 1.4.103 derives these Item identity aliases from Item.name at runtime.
 * They are absent from its persisted Item schema. Older RMU versions can
 * still persist an alias; never suppress a field that is actually present.
 * In particular, spell-list.system.profession is NOT a derived alias. */
const DERIVED_ITEM_ALIASES = Object.freeze({
  race: 'system.race', culture: 'system.culture',
  profession: 'system.profession', skill: 'system.name', talent: 'system.name'
});
export function isAbsentDerivedItemAlias(source, path) {
  return DERIVED_ITEM_ALIASES[source?.type] === path &&
    !Object.hasOwn(source.system ?? {}, path.slice('system.'.length));
}
