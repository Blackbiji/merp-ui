import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeCatalogue } from '../tools/publication/compact-catalogues.mjs';
import { decodeModuleJson, loadMerpRmuData, invalidateModuleJson } from '../scripts/merp-rmu/json-loader.js';
import { folderDefinition } from '../scripts/merp-rmu/content-folders.js';

const passage = 'Éowyn — English & français. '.repeat(30);
const source = { name: 'Text', items: [{ html: passage }, { html: passage }], value: null };

test('only long identical text is pooled and the installation keeps the original object structure', () => {
  const packed = JSON.parse(encodeCatalogue(source));
  assert.deepEqual(packed.$merpTextsV1, [passage]);
  const data = decodeModuleJson(packed);
  assert.deepEqual(data, source);
  assert.ok(Object.isFrozen(data.items[1]));
  assert.notEqual(data.items[0], data.items[1]);
  assert.deepEqual(decodeModuleJson({ id: 1 }), { id: 1 });
  assert.equal(decodeModuleJson(null), null);
  assert.throws(() => encodeCatalogue({ $merpText: 0 }), /Reserved/);
});

test('bad text references fail explicitly, including invalid indices and ambiguous objects', () => {
  for (const data of [{ $merpText: -1 }, { $merpText: 1 }, { $merpText: '0' }, { $merpText: 0, name: 'other' }]) {
    assert.throws(() => decodeModuleJson({ $merpTextsV1: [passage], data }), /Invalid/);
  }
  assert.throws(() => decodeModuleJson({ $merpTextsV1: 1 }), /Invalid/);
});

test('failed loads are retried, readers share the frozen response and installers receive separate copies', async t => {
  let fetches = 0;
  t.mock.method(globalThis, 'fetch', async path => {
    assert.equal(path, 'modules/merp-ui/data/merp-rmu/khazad.json');
    fetches++;
    return { ok: true, json: async () => fetches === 1
      ? { $merpTextsV1: [], data: { $merpText: 3 } } : JSON.parse(encodeCatalogue(source)) };
  });
  t.after(() => invalidateModuleJson());
  await assert.rejects(loadMerpRmuData(), /Invalid/);
  const read = () => loadMerpRmuData({ readOnly: true });
  const [a, b, copy, other] = await Promise.all([read(), read(), loadMerpRmuData(), loadMerpRmuData()]);
  assert.equal(fetches, 2);
  assert.equal(a, b);
  assert.throws(() => { a.items[0].html = ''; }, TypeError);
  copy.items[0].html = '';
  assert.deepEqual(a, source);
  assert.deepEqual(other, source);
});

test('the full frozen catalogue and a mutable copy generate identical campaign languages', async () => {
  const {merpRmuCampaignLanguagesFromCultures} = await import('../scripts/merp-rmu/culture-languages.js');
  const data = JSON.parse(readFileSync('data/merp-rmu/khazad.json'));
  const packed = decodeModuleJson(JSON.parse(encodeCatalogue(data)));
  for (const languageCode of ['en', 'fr']) {
    assert.deepEqual(merpRmuCampaignLanguagesFromCultures(packed, { languageCode }),
      merpRmuCampaignLanguagesFromCultures(data, { languageCode }));
  }
});

test('legacy folder names resolve to roots and translated definitions retain their parents', () => {
  const child = Object.freeze({ key: 'child', parent: 'root', localizations: {fr:{name:'Fils'}} });
  assert.deepEqual(folderDefinition('root'), {key:'root', name:'root', parent:null});
  assert.equal(folderDefinition(child), child);
});
