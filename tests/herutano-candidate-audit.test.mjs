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

import {filterLimitedBaseSpellListChoices,limitedBaseSpellListCapReached,merpPrimeStatsForProfession} from '../scripts/merp-rmu/creation-rules.js';
import {registerCreationRestrictionHooks} from '../scripts/merp-rmu/creation-adapter.js';
const options=expected.map((name,i)=>({name,_spellListUuid:'Compendium.test.Item.'+i}));
const group={profession:'Herutano',realms:'Mentalism',spellLists:options};
const skill={category:'Spellcasting',name:'Base'};
const actor=(n,profession='Herutano')=>({documentName:'Actor',items:[{type:'profession',name:profession},...options.slice(0,n).map((o,i)=>({id:String(i),type:'skill',name:'Base Spell List',system:{specialization:o.name,spellListUuid:o._spellListUuid}}))]});
test('Herutano: all 84 combinations of six out of nine block the seventh; every existing slot remains editable',()=>{
 assert.deepEqual(merpPrimeStatsForProfession({profession:'Herutano'}),['Pr','SD']);
 const snapshot=JSON.stringify(group);
 let count=0;
 for(let a=0;a<9;a++)for(let b=a+1;b<9;b++)for(let c=b+1;c<9;c++){
   const chosen=options.filter((_,i)=>![a,b,c].includes(i));
   const x=actor(0);
   x.items.push(...chosen.map((o,i)=>({id:String(i),type:'skill',name:'Base Spell List',system:{specialization:o.name}})));
   assert.equal(filterLimitedBaseSpellListChoices([group],x,{skill})[0].spellLists.length,0);
   assert.equal(limitedBaseSpellListCapReached(x),true);
   for(let i=0;i<6;i++)assert.equal(filterLimitedBaseSpellListChoices([group],x,{skill,excludeId:String(i)})[0].spellLists.length,4);
   count++;
 }
 assert.equal(count,84);
 assert.equal(JSON.stringify(group),snapshot);
 for(let n=0;n<6;n++)assert.equal(filterLimitedBaseSpellListChoices([group],actor(n),{skill})[0].spellLists.length,9-n);
});
test('cap does not filter other spell categories or other professions',()=>{
 const groups=[group];
 for(const name of ['Open','Closed','Restricted','Restricted Spell List'])assert.equal(filterLimitedBaseSpellListChoices(groups,actor(6),{skill:{category:'Spellcasting',name}}),groups);
 assert.equal(filterLimitedBaseSpellListChoices(groups,actor(6,'Bard'),{skill}),groups);
 assert.equal(limitedBaseSpellListCapReached(actor(6,'Bard')),false);
});
test('single-item preCreate hook rejects seventh Base list, permits sixth and non-Base skills',()=>{
 const handlers=[];
 const oldHooks=globalThis.Hooks,oldUi=globalThis.ui;
 globalThis.Hooks={on:(name,fn)=>{if(name==='preCreateItem')handlers.push(fn);}};
 globalThis.ui={notifications:{warn:()=>{}}};
 try{
  registerCreationRestrictionHooks({embeddedSpellListIdentity:i=>({uuid:i.system.spellListUuid,name:i.system.specialization}),isInvalidStartlightName:()=>false});
  const guard=handlers.at(-1);
  const item=(n,name='Base Spell List')=>({parent:actor(n),type:'skill',name,system:{specialization:options[6].name,spellListUuid:options[6]._spellListUuid}});
  assert.equal(guard(item(5)),undefined);
  assert.equal(guard(item(6)),false);
  assert.equal(guard(item(6,'Restricted Spell List')),undefined);
 }finally{globalThis.Hooks=oldHooks;globalThis.ui=oldUi;}
});
