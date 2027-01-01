import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { ClassicLevel } from 'classic-level';

// These are existing private RollTables. Keep all TableResult references and
// the public document IDs stable when updating the editorial text.
const parents = [
  { species: 'wolf', id: '7JWt3bPc6Y1caPuJ', results: 535 },
  { species: 'warg', id: '117558b93eeff76b', results: 520 }
];

function readSources(root) {
  return parents.map(parent => {
    const path = join(root, 'editorial/lore', parent.species + '.json');
    const source = JSON.parse(readFileSync(path, 'utf8'));
    assert.equal(source?.subject, parent.species, 'Wrong subject in ' + path);
    return { ...parent, source };
  });
}

function loreFlags(table, { species, id, results }) {
  assert.equal(table?._id, id, 'Unexpected RollTable ID for ' + species);
  const flags = table.flags?.['merp-ui'];
  assert.equal(flags?.creatureLoreTable?.creatureKey, species, 'Wrong Lore table for ' + species);
  assert.equal(flags.creatureLoreTable.gmOnly, true, 'Lore table must be private for ' + species);
  assert.equal(table.results?.length, results, 'Unexpected result count for ' + species);
  return flags;
}

// Works on both LevelDB parents (result IDs) and Foundry CLI documents
// (hydrated results). The source file must survive verbatim as JSON data.
export function verifySpeciesLore(tables, root = process.cwd()) {
  assert.equal(tables.length, parents.length);
  for (const parent of readSources(root)) {
    const flags = loreFlags(tables.find(table => table?._id === parent.id), parent);
    assert.deepEqual(flags.speciesLore, parent.source, 'Missing or stale speciesLore for ' + parent.species);
  }
}

export async function buildSpeciesLore(root) {
  assert.ok(process.env.CI === 'true' && process.env.MERPUI_OFFLINE_PACK_COMPACTION === '1',
    'Species Lore can only be built in the offline pack workflow');
  const sources = readSources(root);
  const db = new ClassicLevel(join(root, 'packs/merp-ui-lore'), {
    createIfMissing: false, valueEncoding: 'json'
  });
  try {
    const keys = sources.map(({ id }) => '!tables!' + id);
    const tables = await db.getMany(keys);
    const updates = [];
    for (const [i, parent] of sources.entries()) {
      const table = tables[i];
      const flags = loreFlags(table, parent);
      assert.ok(table.results.every(id => typeof id === 'string' && id.length === 16),
        'Expected native TableResult references for ' + parent.species);
      if (isDeepStrictEqual(flags.speciesLore, parent.source)) continue;
      flags.speciesLore = parent.source;
      updates.push({ type: 'put', key: keys[i], value: table });
    }
    // Validate both destinations before committing a single atomic write.
    if (updates.length) await db.batch(updates);
    verifySpeciesLore(await db.getMany(keys), root);
    console.log('Verified species Lore on both private RollTables, updated ' + updates.length);
  } finally {
    await db.close();
  }
}
