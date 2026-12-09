import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const entries=read('data/merp-rmu/non-rmu-spell-lists.json').spellLists.filter(e=>e.key.startsWith('herutano-'));
const manifest=read('source/compendiums/content-sync-manifest.json');
const stableIds=['z4YY9FhCX2F4jznS','mxNWLjjDWKPPAhm8','EToBm4TNtZZ5BXSj','MT9vHUUV596fPrLY','dZHaOfunC0aTvJlR','heI5AmNROAzsAvhI','KPupHf5TYOollvON','SLo5I9mxyXM7StBs'];
test('Herutano: all 161 bilingual spell keys and eight stable UUIDs',()=>{
 let count=0;const keys=new Set();const ids=new Set();
 const fr=read('lang/fr.json'),en=read('lang/en.json');
 for(const e of entries){
  for(const s of e.document.system.spells){
   assert.ok(s.label.startsWith('MERP_RMU.Herutano.'));assert.ok(!keys.has(s.label));keys.add(s.label);
   for(const [l,dict] of [['fr',fr],['en',en]]){assert.equal(dict[s.label],s.localizations[l].name);assert.equal(dict[s.descriptionLabel],s.localizations[l].description);}
   count++;
  }
  const row=manifest.packs.find(p=>p.name==='merp-rmu-spell-lists').sources.find(r=>r.key===e.key);
  assert.equal(createHash('sha256').update(readFileSync(row.file)).digest('hex'),row.hash);ids.add(row.id);
  assert.equal(e.document.flags['merp-ui'].profession,'Herutano');
  assert.equal(e.document.flags['merp-ui'].merpRealm,'Mentalism');
  assert.ok(!/Razak-Zinul|Canalisation|khazâdes/i.test(e.localizations.fr.system.notes));
 }
 assert.equal(count,161);assert.deepEqual(ids,new Set(stableIds));
});
