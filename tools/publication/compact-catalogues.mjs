import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeModuleJson } from '../../scripts/merp-rmu/json-loader.js';

// Keep the Git sources human-readable. Only identical text is shared, so
// mutable documents never acquire shared object references when loaded.
export function encodeCatalogue(source) {
  const counts = new Map();
  function count(value) {
    if (typeof value === 'string' && value.length >= 512) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    } else if (value && typeof value === 'object') {
      assert(!Object.hasOwn(value, '$merpText'), 'Reserved catalogue property');
      for (const child of Object.values(value)) count(child);
    }
  }
  count(source);
  const texts = [...counts.keys()].filter(text => counts.get(text) > 1);
  if (!texts.length) return JSON.stringify(source);
  const indices = new Map(texts.map((text, i) => [text, i]));
  const data = JSON.stringify(source, (_, value) =>
    indices.has(value) ? { $merpText: indices.get(value) } : value);
  return `{"$merpTextsV1":${JSON.stringify(texts)},"data":${data}}`;
}

export function compactStagedCatalogues(stage) {
  for (const name of ['khazad', 'profession-descriptions', 'herbs-v1']) {
    const path = join(stage, 'data', 'merp-rmu', name + '.json');
    const source = JSON.parse(readFileSync(path, 'utf8'));
    const packed = encodeCatalogue(source);
    assert.deepStrictEqual(decodeModuleJson(JSON.parse(packed)), source, name);
    writeFileSync(path, packed);
  }
}
