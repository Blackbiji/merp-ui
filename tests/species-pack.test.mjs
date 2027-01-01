import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ClassicLevel } from 'classic-level';
import { buildSpeciesLore, verifySpeciesLore } from '../tools/publication/species-lore.mjs';

const species = [
  ['wolf', '7JWt3bPc6Y1caPuJ', 535],
  ['warg', '117558b93eeff76b', 520]
];

// Never write to, or even open, the distribution database during this test.
async function withPack(root, callback) {
  const db = new ClassicLevel(join(root, 'packs/merp-ui-lore'), {
    createIfMissing: false, valueEncoding: 'utf8'
  });
  try {
    return await callback(db);
  } finally {
    await db.close();
  }
}

test('Species Lore updates only the two private parent flags, preserving all 1,055 results', async t => {
  const root = mkdtempSync(join(tmpdir(), 'merp-ui-species-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['packs/merp-ui-lore', 'editorial/lore']) {
    cpSync(path, join(root, path), { recursive: true });
  }
  const readPack = () => withPack(root, async db => new Map(await db.iterator().all()));
  const built = await readPack();
  assert.equal(built.size, 283 + 3584 + 26);
  const parents = [];
  for (const [key, id, count] of species) {
    const table = JSON.parse(built.get('!tables!' + id));
    parents.push(table);
    const source = JSON.parse(readFileSync(join(root, 'editorial/lore', key + '.json'), 'utf8'));
    assert.equal(table._id, id);
    assert.equal(source.subject, key);
    assert.deepEqual(table.flags['merp-ui'].speciesLore, source);
    assert.equal(table.results.length, count);
    assert.equal(new Set(table.results).size, count);
    for (const result of table.results) assert.ok(built.has('!tables.results!' + id + '.' + result));
  }
  verifySpeciesLore(parents, root);

  for (const key of ['CI', 'MERPUI_OFFLINE_PACK_COMPACTION']) {
    const saved = process.env[key];
    t.after(() => {
      if (saved === undefined) delete process.env[key];
      else process.env[key] = saved;
    });
  }
  process.env.CI = 'true';
  process.env.MERPUI_OFFLINE_PACK_COMPACTION = '1';
  const saveParents = () => withPack(root, db => db.batch(parents.map(table => ({
    type: 'put', key: '!tables!' + table._id, value: JSON.stringify(table)
  }))));

  // Start from the old layout and ensure an invalid second table cannot
  // cause the first one to be updated on its own.
  for (const table of parents) delete table.flags['merp-ui'].speciesLore;
  assert.throws(() => verifySpeciesLore(parents, root), /speciesLore/);
  parents[1].flags['merp-ui'].creatureLoreTable.gmOnly = false;
  await saveParents();
  const invalid = await readPack();
  await assert.rejects(buildSpeciesLore(root), /private/);
  assert.deepEqual(await readPack(), invalid);

  parents[1].flags['merp-ui'].creatureLoreTable.gmOnly = true;
  await saveParents();
  await buildSpeciesLore(root);
  assert.deepEqual(await readPack(), built);
  await buildSpeciesLore(root);
  assert.deepEqual(await readPack(), built);
});
