import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyVracaraDefinitions,selectVracaraSpells,matchesVracaraSource,finalizeVracaraDocument,legacyVracaraSplitInUse} from '../scripts/merp-rmu/vracara-native-lists.js';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const config=read('data/merp-rmu/vracara-native-spell-lists.json');
const base=read('data/merp-rmu/khazad.json').rmuNativeSpellLists;
const defs=applyVracaraDefinitions(base,config);
const vracara=defs.filter(d=>d.targetProfession==='Vracara');
const get=key=>vracara.find(d=>d.key==='vracara-'+key);
const spells=config.sourceSpells.map(s=>({...s,spellType:'U',range:'touch',marker:s.level*7}));
test('six source definitions, six distinct FR and EN names, other professions untouched',()=>{
 assert.equal(vracara.length,6);
 assert.deepEqual(new Set(vracara.map(d=>d.localizations.fr.name)),new Set(['Loi du Sang','Loi des Os','Loi des Muscles','Loi des Nerfs','Loi des Organes','Canaux Sombres']));
 assert.deepEqual(new Set(vracara.map(d=>d.localizations.en.name)),new Set(['Blood Law','Bone Law','Muscle Law','Nerve Law','Organ Law','Dark Channels']));
 assert.ok(vracara.every(d=>d.realm==='Channeling,Mentalism'&&d.targetListType==='Base'));
 assert.equal(get('dark-channels').sourceListType,'Evil');
 for(let i=0;i<base.length;i++) if(base[i].targetProfession!=='Vracara') assert.equal(defs[i],base[i]);
});
test('verified 25 spell identities split into 13+13, Diagnosis only shared; unchanged levels and mechanics',()=>{
 const before=JSON.stringify(spells);
 const n=selectVracaraSpells(get('nerve-law'),spells),o=selectVracaraSpells(get('organ-law'),spells);
 assert.deepEqual(n.map(s=>s.level),[1,4,5,9,12,14,16,19,20,25,30,40,50]);
 assert.deepEqual(o.map(s=>s.level),[1,2,3,6,7,8,10,11,13,15,17,18,35]);
 assert.deepEqual(n.filter(s=>o.includes(s)).map(s=>s.name),['Diagnosis']);
 assert.equal(new Set([...n,...o]).size,25);
 assert.equal(JSON.stringify(spells),before);
 for(const a of [n,o]) for(const s of a) assert.equal(s,spells.find(x=>x.level===s.level));
 assert.equal(selectVracaraSpells(get('blood-law'),spells),spells);
 for(const key of ['nerve-law','organ-law']){
  assert.throws(()=>selectVracaraSpells(get(key),spells.slice(1)),/source differs/);
  assert.throws(()=>selectVracaraSpells(get(key),[...spells,{level:99,name:'Unclassified'}]),/source differs/);
  assert.throws(()=>selectVracaraSpells(get(key),spells.map(s=>s.level===5?{...s,name:'Changed'}:s)),/source differs/);
 }
});
test('source realm and classification checked; preserve the native notes',()=>{
 const def=get('nerve-law');const hit={name:'Nerve & Organ Law',type:'spell-list',system:{realms:'Channeling',listType:'Closed'}};
 assert.equal(matchesVracaraSource(hit,def),true);
 assert.equal(matchesVracaraSource({...hit,system:{...hit.system,listType:'Base'}},def),false);
 assert.equal(matchesVracaraSource({...hit,system:{...hit.system,realms:'Mentalism'}},def),false);
 const doc={name:'Loi des Nerfs',system:{notes:'<h2>Nerve &amp; Organ Law</h2><p>Native rule</p>'}};
 finalizeVracaraDocument(def,doc,'fr');assert.match(doc.system.notes,/<h2>Loi des Nerfs<\/h2>/);assert.match(doc.system.notes,/<p>Native rule<\/p>/);
});
test('legacy learned UUID or name blocks split, no block for new lists or unrelated actors',()=>{
 const doc={id:'mh8f0f27dc02d8fb',uuid:'Compendium.merp-ui.merp-rmu-spell-lists.Item.mh8f0f27dc02d8fb',name:'Nerve & Organ Law'};
 const actor={items:[{type:'profession',name:'Vracara'},{type:'skill',system:{spellListUuid:doc.uuid}}]};
 assert.equal(legacyVracaraSplitInUse([doc],[actor]),true);
 assert.equal(legacyVracaraSplitInUse([doc],[{items:[actor.items[0],{type:'skill',system:{specialization:'Loi des Nerfs et Organes'}}]}]),true);
 assert.equal(legacyVracaraSplitInUse([doc],[{items:[]}]),false);
 assert.equal(legacyVracaraSplitInUse([{...doc,name:'Organ Law'}],()=>{throw Error('must not enumerate actors')}),false);
});
