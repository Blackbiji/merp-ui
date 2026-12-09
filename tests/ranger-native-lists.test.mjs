import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withRangerReferences,sharedBaseDefinitions,matchingNativeBaseEntry,allowedSharedNativeReferences,mergeSharedBaseChoices,filterMerpSpellChoices,extendSharedBaseChoices} from '../scripts/merp-rmu/native-spell-list-bridge.js';
const config=JSON.parse(readFileSync(new URL('../data/merp-rmu/ranger-native-spell-lists.json',import.meta.url),'utf8'));
const prior={key:'example',name:'Example',sourceProfession:'Druid',targetProfession:'Animist',realm:'Channeling'};
const base={rmuNativeSpellLists:[prior]};
const data=withRangerReferences(base,config);
const defs=sharedBaseDefinitions(data,'Rôdeur');
const PACK='rmu-spell-law.spell-lists';
const uuid=id=>`Compendium.${PACK}.Item.${id}`;
const index=defs.map(d=>({_id:d.sourceId,name:d.name,type:'spell-list',system:{profession:'Ranger',realms:'Channeling',listType:'Base'}}));
const extra={_id:config.excludedNativeBase.uuid.split('.').at(-1),name:'Beastly Ways',type:'spell-list',system:{profession:'Ranger',realms:'Channeling',listType:'Base'}};
const choice=e=>({name:e.name,_spellListUuid:uuid(e._id)});
const custom={name:'Invocations de la Nature',_spellListUuid:config.customBase.uuid};
const group=(profession,spellLists)=>({profession,realms:'Channeling',groupName:`Channeling ${profession}`,spellLists});
const actor={items:[{type:'profession',name:'Rôdeur',flags:{'merp-ui':{key:'ranger'}}}],system:{_profession:{name:'Rôdeur',profession:'Rôdeur',realms:'Channeling',spellCastingGroup:'Semi',numberOfBaseLists:6}}};
const skill={category:'Spellcasting',name:'Base'};
test('five native references and existing custom sixth; other professions untouched',()=>{
 assert.equal(defs.length,5);assert.equal(base.rmuNativeSpellLists.length,1);assert.equal(data.rmuNativeSpellLists[0],prior);
 assert.equal(sharedBaseDefinitions(data,'Animist').length,1);
 assert.equal(new Set([...defs.map(d=>uuid(d.sourceId)),custom._spellListUuid]).size,6);
 assert.throws(()=>withRangerReferences(base,{...config,rmuNativeSpellLists:defs.slice(1)}));
});
test('exact native owner, realm, class, UUID; Beastly Ways excluded',()=>{
 const refs=allowedSharedNativeReferences([...index,extra],defs,PACK);
 assert.equal(refs.size,5);assert.ok(!refs.has(config.excludedNativeBase.uuid));
 const d=defs[0],e=index[0];
 for(const bad of [{...e,_id:'wrong'},{...e,system:{...e.system,profession:'Druid'}},{...e,system:{...e.system,realms:'Essence'}},{...e,system:{...e.system,listType:'Closed'}}])assert.equal(matchingNativeBaseEntry([bad],d),null);
});
test('merge only eligible native references, retaining existing custom and avoiding duplicate UUIDs',()=>{
 const refs=allowedSharedNativeReferences([...index,extra],defs,PACK);
 const source=[group('Ranger',[...index.map(choice),choice(extra)])];
 const existing=[group('Rôdeur',[custom,choice(index[0])])];
 const before=JSON.stringify(existing);
 const result=mergeSharedBaseChoices(existing,source,refs,'Rôdeur','Channeling');
 assert.equal(result.length,1);assert.equal(result[0].spellLists.length,6);
 assert.equal(new Set(result[0].spellLists.map(e=>e._spellListUuid)).size,6);
 assert.equal(JSON.stringify(existing),before);
 const partial=mergeSharedBaseChoices([group('Rôdeur',[custom])],[group('Ranger',[choice(index[1])])],refs,'Rôdeur','Channeling');
 assert.equal(partial[0].spellLists.length,2);
});
test('exclude extra native Base for new Ranger choices only; preserve legacy and other categories',()=>{
 const groups=[group('Rôdeur',[custom,choice(extra)])];const before=JSON.stringify(groups);
 assert.deepEqual(filterMerpSpellChoices(groups,actor,skill,data,index)[0].spellLists,[custom]);
 assert.equal(JSON.stringify(groups),before);
 const held={...actor,items:[...actor.items,{type:'skill',system:{spellListUuid:config.excludedNativeBase.uuid}}]};
 assert.deepEqual(filterMerpSpellChoices(groups,held,skill,data,index),groups);
 assert.deepEqual(filterMerpSpellChoices(groups,actor,{...skill,name:'Open'},data,index),groups);
 assert.deepEqual(filterMerpSpellChoices(groups,{items:[{type:'profession',name:'Animist',flags:{'merp-ui':{key:'animist'}}}]},skill,data,index),groups);
});
test('runtime existing bridge uses native lookup with a temporary Ranger profession, never edits Actor',async()=>{
 const oldGame=globalThis.game,oldFetch=globalThis.fetch;
 globalThis.game={packs:new Map([[PACK,{collection:PACK,getIndex:async()=>[...index,extra]}]]),modules:new Map([['rmu-spell-law',{active:true}]])};
 globalThis.fetch=async path=>({ok:true,json:async()=>structuredClone(String(path).endsWith('khazad.json')?base:config)});
 const snapshot=JSON.stringify(actor);
 try{
  const result=await extendSharedBaseChoices([group('Rôdeur',[custom])],{_actor:actor},skill,async view=>{
   assert.equal(view.profession,'Ranger');assert.equal(view.numberOfBaseLists,6);assert.equal(view.spellCastingGroup,'Semi');
   return [group('Ranger',[...index.map(choice),choice(extra)])];
  });
  assert.equal(result[0].spellLists.length,6);assert.equal(JSON.stringify(actor),snapshot);
 }finally{globalThis.game=oldGame;globalThis.fetch=oldFetch;}
});
