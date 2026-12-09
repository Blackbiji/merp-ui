import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const manifest=read('source/compendiums/content-sync-manifest.json');
const catalog=read('data/merp-rmu/khazad.json');
const lists=read('data/merp-rmu/non-rmu-spell-lists.json').spellLists;
const expected=['Attack Mastery','Defense Mastery','External Concentrations','Elven Inorganic Skills','Liquid/Gas Skills','Meditative Healing','Other Realm Imbedding','Own Realm Imbedding','Understanding Mastery'];
test('Herutano: preserve six-base-list profession and nine distinct configured candidates (Bates v2.5 p.147)',()=>{
 const prof=read('source/compendiums/merp-rmu-professions/herutano.json').document.system;
 assert.equal(prof.realms,'Mentalism');
 assert.equal(prof.spellCastingGroup,'Pure');
 assert.equal(prof.numberOfBaseLists,6);
 const custom=lists.filter(x=>x.document.system.profession==='Herutano');
 const native=catalog.rmuNativeSpellLists.filter(x=>x.targetProfession==='Herutano');
 const names=[...custom.map(x=>x.document.system.name),...native.map(x=>x.targetName??x.name)];
 assert.deepEqual(names.sort(),expected.slice().sort());
 assert.ok(custom.every(x=>x.document.system.realms==='Mentalism'&&x.document.system.listType==='Base'));
 const rows=manifest.packs.find(p=>p.name==='merp-rmu-spell-lists').sources;
 for(const entry of custom){
  const row=rows.find(x=>x.key===entry.key);
  assert.ok(row?.id,entry.key);
  assert.equal(read(row.file).document.system.name,entry.document.system.name);
 }
 const ids=rows.filter(x=>x.key.startsWith('herutano-')).map(x=>x.id);
 assert.equal(new Set(ids).size,ids.length);
 // This checks candidate identity, NOT the fidelity of spell effects.
 // Existing Self Healing bridge and borrowed list content remain provisional.
});
