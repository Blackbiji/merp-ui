// Derive Foundry i18n labels from the existing canonical Seer sources.
// Never alter a spell's identity, level, effects or editorial translation.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const read = path => JSON.parse(readFileSync(path,'utf8'));
const entries = read('data/merp-rmu/non-rmu-spell-lists.json').spellLists.filter(e=>e.key.startsWith('seer-'));
assert.equal(entries.length,6);
const labels = new Set();
const dictionaries = Object.fromEntries(['fr','en'].map(lang=>[lang,read(`lang/${lang}.json`)]));
let count=0;
for (const entry of entries) {
  const path=`source/compendiums/merp-rmu-spell-lists/${entry.key}.json`;
  const source=existsSync(path)?read(path):entry;
  assert.deepEqual(source.document,entry.document,entry.key);
  assert.deepEqual(source.localizations,entry.localizations,entry.key);
  for (const spell of source.document.system.spells) {
    for (const [key,field] of [[spell.label,'name'],[spell.descriptionLabel,'description']]) {
      assert.ok(key?.startsWith('MERP_RMU.Seer.spells.')&&!labels.has(key),key);
      labels.add(key);
      for (const lang of ['fr','en']) {
        const value=spell.localizations?.[lang]?.[field];
        assert.ok(typeof value==='string'&&value.trim(),`${key}/${lang}`);
        dictionaries[lang][key]=value;
      }
    }
    count++;
  }
}
assert.equal(count,136);
assert.equal(labels.size,272);
for (const lang of ['fr','en']) {
  const path=`lang/${lang}.json`;
  const output=JSON.stringify(dictionaries[lang],null,2)+'\n';
  if (process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),output,path);
  else if (readFileSync(path,'utf8')!==output) writeFileSync(path,output);
}
console.log(`Seer: ${count} spells, ${labels.size} translation keys in each language`);
