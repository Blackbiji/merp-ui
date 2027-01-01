import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { ClassicLevel } from 'classic-level';
import { loreIndex } from '../../scripts/merp-rmu/bestiary-index.js';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const bilingual = ([fr, en]) => '<p lang="fr">' + escape(fr) + '</p><p lang="en">' + escape(en) + '</p>';
const name = pair => [...new Set(pair)].join(' / ');
const roles = [
  ...[1, 2, 3, 4, 5].map(i => ['k' + i, 'Savoir ' + i + ' / Lore ' + i]),
  ['v', 'À vue / In sight'], ['n', 'Dans le noir / In darkness'],
  ['f', 'Après identification / After identification'], ['error', 'Fausse piste / False lead']
];

function checkPair(pair, label) {
  assert.ok(Array.isArray(pair) && pair.length === 2 && pair.every(s => typeof s === 'string' && s.trim()),
    'Expected French and English text for ' + label);
}

// Reuse the editorial JournalEntry tree. The IDs are scoped to each pack.
function bestiaryRows(root) {
  const { fields, scenes } = read(join(root, 'editorial/lore/bestiary.json'));
  const keys = Object.keys(loreIndex).sort();
  assert.equal(keys.length, 281);
  assert.deepEqual(Object.keys(scenes).sort(), keys, 'Lore scenes and journal index differ');
  for (const [skill, rows] of Object.entries(fields)) {
    assert.ok(Array.isArray(rows) && rows.length === 6, 'Expected five tiers and a false lead for ' + skill);
    rows.forEach((pair, i) => checkPair(pair, skill + '/' + i));
  }
  const rows = new Map(), journals = new Map();
  const directory = join(root, 'editorial/bestiary');
  for (const file of readdirSync(directory).filter(f => f.endsWith('.json')).sort()) {
    for (const [key, doc] of Object.entries(read(join(directory, file)))) {
      if (key.startsWith('!folders!')) rows.set(key, { ...doc, type: 'RollTable' });
      if (key.startsWith('!journal!')) journals.set(doc._id, doc);
    }
  }
  assert.equal(rows.size, 26);
  for (const folder of rows.values()) {
    if (folder.folder) assert.ok(rows.has('!folders!' + folder.folder), 'Orphan Lore folder ' + folder._id);
  }
  for (const subject of keys) {
    const { id, name: titles, primary, related } = loreIndex[subject];
    const scene = scenes[subject], journal = journals.get(id);
    assert.match(id, /^[a-zA-Z0-9]{16}$/);
    assert.equal(journal?.flags?.['merp-ui']?.bestiaryKey, subject, 'Journal ID mismatch for ' + subject);
    assert.ok(rows.has('!folders!' + journal.folder), 'Missing folder for ' + subject);
    assert.ok(!rows.has('!tables!' + id), 'Duplicate Lore ID ' + id);
    checkPair(titles, subject);
    for (const key of ['v', 'n', 'f', 'id']) checkPair(scene[key], subject + '/' + key);
    const selected = Object.fromEntries([primary, ...related].map(skill => {
      assert.ok(Object.hasOwn(fields, skill), 'Unknown Lore field ' + skill + ' for ' + subject);
      return [skill, fields[skill]];
    }));
    // The private resolver uses the scene and only the specialities relevant
    // to this subject. The native table presents the nine primary entries.
    const fieldLore = { subject, scene, fields: selected };
    const texts = [...fields[primary].slice(0, 5), scene.v, scene.n, scene.f, fields[primary][5]];
    const results = roles.map(([role, label], i) => {
      const resultId = createHash('sha256').update('merp-ui|field-lore|' + id + '|' + role).digest('hex').slice(0, 16);
      const key = '!tables.results!' + id + '.' + resultId;
      assert.ok(!rows.has(key), 'Duplicate TableResult ID ' + key);
      rows.set(key, { _id: resultId, type: 'text', name: label, description: bilingual(texts[i]),
        range: [i + 1, i + 1], weight: 1, drawn: false, img: null, flags: {} });
      return resultId;
    });
    rows.set('!tables!' + id, {
      _id: id, name: name(titles), description: bilingual(scene.id), folder: journal.folder, sort: journal.sort,
      img: 'icons/svg/d20-grey.svg', ownership: { default: 0 }, formula: '1d9',
      replacement: false, displayRoll: false, results, flags: { 'merp-ui': { fieldLore } }
    });
  }
  return rows;
}

export async function buildBestiaryLore(root) {
  assert.ok(process.env.CI === 'true' && process.env.MERPUI_OFFLINE_PACK_COMPACTION === '1',
    'Bestiary Lore can only be built in the offline pack workflow');
  const pending = bestiaryRows(root);
  const db = new ClassicLevel(join(root, 'packs/merp-ui-lore'), { createIfMissing: false, valueEncoding: 'json' });
  try {
    let legacy = 0;
    for await (const [key, value] of db.iterator()) {
      const flags = value.flags?.['merp-ui'];
      if (flags?.creatureLoreEntry || flags?.creatureLoreTable) {
        assert.ok(!pending.has(key), 'Legacy Lore ID collision ' + key);
        legacy++;
        continue;
      }
      assert.ok(pending.has(key), 'Unexpected document in the private Lore pack ' + key);
      if (isDeepStrictEqual(value, pending.get(key))) pending.delete(key);
    }
    assert.equal(legacy, 1057, 'Build the original Wolf and Warg tables first');
    if (pending.size) await db.batch(Array.from(pending, ([key, value]) => ({ type: 'put', key, value })));
    console.log('Bestiary Lore: 281 private tables, 2529 linked results, 26 folders, ' + pending.size + ' records updated');
  } finally {
    await db.close();
  }
}

// Compare every native document reconstructed by the official Foundry CLI
// with the source, including the order in which the results were hydrated.
export function verifyBestiaryLore(tables, folders, root = process.cwd()) {
  const expected = bestiaryRows(root);
  assert.equal(tables.length, 281);
  assert.equal(folders.length, 26);
  function check({ _key, ...doc }, key) {
    assert.equal(_key, key);
    assert.deepEqual(doc, expected.get(key), 'Unexpected or stale Lore document ' + key);
    expected.delete(key);
  }
  for (const folder of folders) check(folder, '!folders!' + folder._id);
  for (const table of tables) {
    const results = table.results.map(result => {
      check(result, '!tables.results!' + table._id + '.' + result._id);
      return result._id;
    });
    check({ ...table, results }, '!tables!' + table._id);
  }
  assert.equal(expected.size, 0, 'Missing bestiary Lore documents');
}
