import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {decodeCompendiumSource} from '../scripts/merp-rmu/compendium-source-catalog.js';
import {merpPrimeStatsForProfession} from '../scripts/merp-rmu/creation-rules.js';
import {filterMerpSpellChoices,applyMerpSpellChoicePolicy} from '../scripts/merp-rmu/native-spell-list-bridge.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const policy=read('data/merp-rmu/seer-base-policy.json');
const manifest=read('source/compendiums/content-sync-manifest.json');
const lists=read('data/merp-rmu/non-rmu-spell-lists.json').spellLists.filter(e=>e.key.startsWith('seer-'));
const expected=['Far Visions','Future Visions','Mind Visions','Past Visions','Vision Borrowing','Vision Guard'];
const merp=p=>'Compendium.merp-ui.merp-rmu-spell-lists.Item.'+p.merpId;
const native=p=>'Compendium.rmu-spell-law.spell-lists.Item.'+p.nativeId;
const choice=uuid=>({_spellListUuid:uuid,name:uuid});
const group=spellLists=>({profession:'Seer',realms:'Mentalism',spellLists});
const both=()=>[group(policy.pairs.flatMap(p=>[choice(merp(p)),choice(native(p))]))];
const actor=(refs=[],key='seer',name='Seer')=>({items:[{type:'profession',name,flags:{'merp-ui':{key}}},...refs.map(uuid=>({type:'skill',system:{spellListUuid:uuid}}))]});
const skill={category:'Spellcasting',name:'Base'};
const filter=(groups,a,s=skill)=>filterMerpSpellChoices(groups,a,s,{seerBasePolicy:policy},[]);
const uuids=groups=>groups.flatMap(g=>g.spellLists.map(e=>e._spellListUuid));

test('Bates profile and six existing source lists with unchanged UUIDs and levels',async()=>{
 const old=globalThis.foundry;globalThis.foundry={utils:{deepClone:structuredClone}};
 try {
  assert.deepEqual(merpPrimeStatsForProfession({profession:'Seer'}),['SD','Pr']);
  assert.deepEqual(lists.map(e=>e.document.system.name),expected);
  for(const [packName,keys] of [['merp-rmu-professions',['seer']],['merp-rmu-spell-lists',policy.pairs.map(p=>p.key)]]){
   const rows=manifest.packs.find(p=>p.name===packName).sources;
   const catalog=read('data/merp-rmu/compendium-sources/'+packName+'.json');
   for(const key of keys){
    const row=rows.find(r=>r.key===key);assert.ok(row,key);
    const src=await decodeCompendiumSource(catalog,packName,key,async p=>read(p));
    assert.equal(createHash('sha256').update(JSON.stringify(src,null,2)+'\n').digest('hex'),row.hash,key);
    const s=src.document.system;
    assert.equal(s.realms,'Mentalism');assert.equal(s.profession,'Seer');
    if(key==='seer'){assert.equal(s.spellCastingGroup,'Pure');assert.equal(s.numberOfBaseLists,6);assert.equal(row.id,'SAHjNg77NK4PNLPY');}
    else{assert.equal(row.id,policy.pairs.find(p=>p.key===key).merpId);assert.equal(s.listType,'Base');assert.equal(Math.max(...s.spells.map(x=>x.level)),50);}
   }
  }
 }finally{globalThis.foundry=old;}
});
test('all 136 existing spells resolve bilingual names and descriptions',()=>{
 const keys=new Set();let count=0;
 const dict=Object.fromEntries(['fr','en'].map(l=>[l,read('lang/'+l+'.json')]));
 for(const e of lists)for(const s of e.document.system.spells){
  for(const [k,f] of [[s.label,'name'],[s.descriptionLabel,'description']]){
   assert.ok(!keys.has(k));keys.add(k);
   for(const l of ['fr','en']){assert.ok(s.localizations[l][f]);assert.equal(dict[l][k],s.localizations[l][f]);}
  }count++;
 }
 assert.equal(count,136);assert.equal(keys.size,272);
});
test('both eligible versions reduce to six MERP choices without mutating input',()=>{
 const g=both(),a=actor();const before=JSON.stringify([g,a]);
 assert.deepEqual(uuids(filter(g,a)),policy.pairs.map(merp));assert.equal(JSON.stringify([g,a]),before);
});
test('legacy learned native or MERP references retained, and native fallback if MERP absent',()=>{
 const p=policy.pairs[0],n=native(p),m=merp(p);
 assert.ok(uuids(filter(both(),actor([n]))).includes(n));assert.ok(!uuids(filter(both(),actor([n]))).includes(m));
 assert.ok(uuids(filter(both(),actor([n,m]))).includes(n));assert.ok(uuids(filter(both(),actor([n,m]))).includes(m));
 assert.deepEqual(uuids(filter([group([choice(n)])],actor([m]))),[]);
 assert.deepEqual(uuids(filter([group([choice(n)])],actor())),[n]);
});
test('other professions and Open or Closed lists unchanged; actual async policy loads the JSON',async()=>{
 const g=both();assert.deepEqual(filter(g,actor([],'ranger','Rôdeur')),g);
 for(const name of ['Open','Closed'])assert.deepEqual(filter(g,actor(),{...skill,name}),g);
 const old=globalThis.fetch;globalThis.fetch=async p=>{assert.ok(String(p).endsWith('seer-base-policy.json'));return {ok:true,json:async()=>structuredClone(policy)};};
 try{assert.deepEqual(uuids(await applyMerpSpellChoicePolicy(g,actor(),skill)),policy.pairs.map(merp));}finally{globalThis.fetch=old;}
});
