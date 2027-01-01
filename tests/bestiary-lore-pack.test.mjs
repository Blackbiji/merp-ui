import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ClassicLevel } from 'classic-level';
import { loreIndex } from '../scripts/merp-rmu/bestiary-index.js';
import { buildBestiaryLore } from '../tools/publication/bestiary-lore.mjs';

async function snapshot(root, del = []) {
  const db = new ClassicLevel(join(root, 'packs/merp-ui-lore'), {
    valueEncoding: 'utf8', createIfMissing: false
  });
  try {
    if (del.length) await db.batch(del.map(key => ({ type: 'del', key })));
    return new Map(await db.iterator().all());
  } finally {
    await db.close();
  }
}

test('All 281 bestiary tables link to the right journal and contain only their own bilingual Lore', async t => {
  const root = mkdtempSync(join(tmpdir(), 'merp-ui-bestiary-lore-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const path of ['packs/merp-ui-lore', 'editorial/bestiary', 'editorial/lore/bestiary.json']) {
    cpSync(path, join(root, path), { recursive: true });
  }
  const source = join(root, 'editorial/lore/bestiary.json');
  const { fields, scenes } = JSON.parse(readFileSync(source, 'utf8'));
  const built = await snapshot(root);
  const keys = [...built.keys()];
  assert.equal(keys.filter(k => k.startsWith('!tables!')).length, 283);
  assert.equal(keys.filter(k => k.startsWith('!tables.results!')).length, 3584);
  assert.equal(keys.filter(k => k.startsWith('!folders!')).length, 26);
  const read = key => {
    assert.ok(built.has(key), 'Missing native document ' + key);
    return JSON.parse(built.get(key));
  };
  const generated = new Set(keys.filter(k => k.startsWith('!folders!')));
  assert.equal(Object.keys(loreIndex).length, 281);
  for (const [subject, { id, primary, related }] of Object.entries(loreIndex)) {
    const tableKey = '!tables!' + id;
    const table = read(tableKey), scene = scenes[subject];
    generated.add(tableKey);
    assert.equal(table._id, id);
    assert.equal(table.ownership.default, 0);
    assert.equal(table.displayRoll, false);
    assert.equal(table.formula, '1d9');
    assert.equal(read('!folders!' + table.folder).type, 'RollTable');
    const expectedFields = Object.fromEntries([primary, ...related].map(k => [k, fields[k]]));
    assert.deepEqual(table.flags['merp-ui'].fieldLore, { subject, scene, fields: expectedFields });
    assert.equal(table.results.length, 9);
    const texts = [...fields[primary].slice(0, 5), scene.v, scene.n, scene.f, fields[primary][5]];
    for (const [i, resultId] of table.results.entries()) {
      assert.match(resultId, /^[a-zA-Z0-9]{16}$/);
      const childKey = '!tables.results!' + id + '.' + resultId;
      generated.add(childKey);
      const row = read(childKey);
      assert.equal(row._id, resultId);
      assert.equal(row.type, 'text');
      assert.deepEqual(row.range, [i + 1, i + 1]);
      assert.ok(row.name.trim());
      const paragraphs = [...row.description.matchAll(/<p lang="(fr|en)">([^<]+)<\/p>/g)];
      assert.deepEqual(paragraphs.map(m => m[1]), ['fr', 'en']);
      assert.deepEqual(paragraphs.map(m => m[2].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')),
        texts[i], 'Wrong text in ' + childKey);
    }
  }
  assert.equal(generated.size, 26 + 281 + 2529);

  // Recreate only the new records on a scratch database. Byte equality also
  // guards every legacy table and its original, separately stored results.
  for (const [key, value] of [['CI', 'true'], ['MERPUI_OFFLINE_PACK_COMPACTION', '1']]) {
    const saved = process.env[key];
    t.after(() => {
      if (saved === undefined) delete process.env[key];
      else process.env[key] = saved;
    });
    process.env[key] = value;
  }
  const original = await snapshot(root, [...generated]);
  assert.equal(original.size, 1057);
  await buildBestiaryLore(root);
  assert.deepEqual(await snapshot(root), built);
  await buildBestiaryLore(root);
  assert.deepEqual(await snapshot(root), built);

  // A malformed translation must abort before another valid edit is applied.
  const [first, second] = Object.keys(scenes);
  scenes[first].v[0] += ' …';
  scenes[second].f[1] = '';
  writeFileSync(source, JSON.stringify({ fields, scenes }));
  await assert.rejects(buildBestiaryLore(root), /French and English/);
  assert.deepEqual(await snapshot(root), built);
});
