import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addForcedFieldDeletion} from '../scripts/merp-rmu/document-update-operators.js';
import {compactCreatedActorIdentity,compactEmbeddedIdentityData} from '../scripts/merp-rmu/embedded-identity-compaction.js';
import {planSourceDocumentUpdate} from '../scripts/merp-rmu/content-sync.js';
import {syncCultureLanguagesForActor} from '../scripts/merp-rmu/culture-languages.js';

class ForcedDeletion {}
function withFoundry(v14) {
  const previous = globalThis.foundry;
  globalThis.foundry = {utils: {deepClone: structuredClone,
    mergeObject: (base, other) => ({...base,...other})},
    ...(v14 ? {data:{operators:{ForcedDeletion}}} : {})};
  return () => { if(previous === undefined) delete globalThis.foundry; else globalThis.foundry=previous; };
}
// Deliberately strict mock: v14 rejects legacy deletion keys; v13 rejects
// native operators. All other fields are applied as ordinary dotted updates.
function applyPatch(item, patch, v14) {
  for(const [path,value] of Object.entries(patch)) {
    const keys=path.split('.'); const key=keys.pop();
    const parent=keys.reduce((obj,k)=>obj[k] ??= {},item);
    if(v14 && value instanceof ForcedDeletion) delete parent[key];
    else if(!v14 && key.startsWith('-=')) {assert.equal(value,null);delete parent[key.slice(2)];}
    else {assert.ok(!key.startsWith('-='));assert.ok(!(value instanceof ForcedDeletion));parent[key]=value;}
  }
}
for(const v14 of [true,false]) {
  const version=v14?'V14':'V13';
  test(`${version}: deletion helper selects the proper syntax`,()=>{
    const restore=withFoundry(v14);
    try {
      const patch={name:'keep'};addForcedFieldDeletion(patch,'flags.merp-ui.ageVariants');
      if(v14) assert.ok(patch['flags.merp-ui.ageVariants'] instanceof ForcedDeletion);
      else assert.equal(patch['flags.merp-ui.-=ageVariants'],null);
      assert.equal(Object.keys(patch).length,2);
    }finally{restore();}
  });
  test(`${version}: compact embedded identity, preserve IDs, mechanics and flags`,async()=>{
    const restore=withFoundry(v14);
    try {
      const item={id:'keep-id',type:'profession',name:'Herutano',parent:{documentName:'Actor'},system:{description:'long text',realms:'Mentalism',numberOfBaseLists:6},flags:{'merp-ui':{compendiumSourceKey:'herutano',compendiumAgeVariants:{},compendiumLocalizations:{},ageVariants:{},localizations:{},resolvedFromCompendium:true,nativeProfessionDefinition:{},custom:42},other:{keep:true}}};
      let writes=0;
      item.update=async (patch,opts)=>{writes++;assert.equal(opts.render,false);assert.equal(opts.merpUiIdentityCompaction,true);applyPatch(item,patch,v14);};
      const r=await compactCreatedActorIdentity(item);assert.equal(r.removed.length,5);assert.equal(item.system.description,'');assert.equal(item.system.realms,'Mentalism');assert.equal(item.system.numberOfBaseLists,6);assert.equal(item.id,'keep-id');assert.equal(item.flags['merp-ui'].custom,42);assert.equal(item.flags.other.keep,true);assert.equal(item.flags['merp-ui'].compendiumSourceKey,'herutano');
      assert.equal((await compactCreatedActorIdentity(item)).compacted,false);assert.equal(writes,1);
    }finally{restore();}
  });
  test(`${version}: source planning deletes only obsolete cultureRanks metadata`,()=>{
    const restore=withFoundry(v14);
    try {
      const source={key:'culture-example',document:{name:'Example',type:'culture',system:{}},localizations:{fr:{system:{description:'FR'}},en:{system:{description:'EN'}}}};
      const old={name:'Example',type:'culture',system:{description:'FR'},flags:{'merp-ui':{compendiumLocalizations:{fr:{system:{description:'FR',cultureRanks:[1]}},en:{system:{description:'EN',cultureRanks:[2]}}}}}};
      const plan=planSourceDocumentUpdate({...old,toObject:()=>structuredClone(old)},source,{key:source.key,hash:'abc'},'merp-rmu-cultures','fr');
      const prefix='flags.merp-ui.compendiumLocalizations.';
      for(const lang of ['fr','en']){
        const path=prefix+lang+'.system.'+(v14?'cultureRanks':'-=cultureRanks');
        if(v14)assert.ok(plan.patch[path] instanceof ForcedDeletion);else assert.equal(plan.patch[path],null);
      }
      assert.ok(!Object.keys(plan.patch).includes('system.cultureRanks'));
      assert.equal(plan.patch['flags.merp-ui.compendiumSourceHash'],'abc');
      assert.deepEqual(old.flags['merp-ui'].compendiumLocalizations.fr.system.cultureRanks,[1]);
    }finally{restore();}
  });
}
test('Never compact world items or unresolved native profession definition',async()=>{
  const restore=withFoundry(true);
  try {
    const item={type:'profession',name:'Example',flags:{'merp-ui':{compendiumSourceKey:'example',nativeProfessionDefinition:{keep:true},ageVariants:{}}},system:{description:''}};
    assert.equal((await compactCreatedActorIdentity(item)).compacted,false);
    const compact=compactEmbeddedIdentityData(item);assert.deepEqual(compact.flags['merp-ui'].nativeProfessionDefinition,{keep:true});assert.ok(!('ageVariants' in compact.flags['merp-ui']));assert.ok('ageVariants' in item.flags['merp-ui']);
  }finally{restore();}
});
test('Compaction reports a rejected deletion instead of claiming success',async()=>{
  const restore=withFoundry(true);
  try {
    const item={type:'race',name:'Human',parent:{documentName:'Actor'},flags:{'merp-ui':{compendiumSourceKey:'human',ageVariants:{}}},system:{description:''},update:async()=>{}};
    await assert.rejects(compactCreatedActorIdentity(item),/Compactage incomplet/);
  }finally{restore();}
});
function makeActor({missing=false,wrong=false,stale=false}={}) {
  const culture={type:'culture',name:'Example',flags:{'merp-ui':{languages:{sourceStatus:'verified',starting:[{name:'Westron',spoken:3,written:0}]}}}};
  const actor={type:'Character',name:'Example',documentName:'Actor',items:[{type:'profession'},culture],writes:0,created:0};
  const skill=(name,ranks,personal=0)=>({type:'skill',name:'Spoken',system:{specialization:name,cultureRanks:ranks,ranks:personal},flags:{'merp-ui':{cultureLanguage:true,cultureLanguageSpecialization:name}},getFlag(m,k){return this.flags[m]?.[k]},async update(p){actor.writes++;applyPatch(this,p,true)},async delete(){actor.writes++;actor.items=actor.items.filter(i=>i!==this);}});
  if(!missing)actor.items.push(skill('Westron',wrong?1:3,2));
  if(stale)actor.items.push(skill('Old tongue',2,1));
  actor.createEmbeddedDocuments=async(type,data,options)=>{assert.equal(type,'Item');assert.equal(options.merpUiCultureLanguageSync,true);actor.created+=data.length;actor.items.push(...data);return data;};
  return actor;
}
async function withLanguageMocks(fn) {
  const oldGame=globalThis.game,oldLog=console.log;let reads=0,logs=0;
  const pack={async getIndex(){reads++;return [{_id:'s',type:'skill',name:'Spoken'},{_id:'w',type:'skill',name:'Written'}]},async getDocument(id){reads++;return {uuid:`Compendium.rmu.core.Item.${id}`,toObject:()=>({type:'skill',name:id==='s'?'Spoken':'Written',system:{ranks:0}})}}};
  globalThis.game={items:{contents:[]},packs:{get:()=>pack}};console.log=()=>{logs++};
  try{await fn(()=>({reads,logs}));}finally{console.log=oldLog;if(oldGame===undefined)delete globalThis.game;else globalThis.game=oldGame;}
}
test('Existing unchanged language skills: no source reads, writes or console noise',async()=>withLanguageMocks(async counts=>{
  const a=makeActor(); const r=await syncCultureLanguagesForActor(a);assert.deepEqual(counts(),{reads:0,logs:0});assert.equal(r.updated,0);assert.equal(a.writes,0);assert.equal(a.created,0);
}));
test('Existing language skill rank update and stale rank clearing need no source reads',async()=>withLanguageMocks(async counts=>{
  const a=makeActor({wrong:true,stale:true});const r=await syncCultureLanguagesForActor(a);assert.deepEqual(counts(),{reads:0,logs:1});assert.equal(r.updated,1);assert.equal(r.cleared,1);assert.equal(a.items[2].system.cultureRanks,3);assert.equal(a.items[2].system.ranks,2);assert.equal(a.items[3].system.cultureRanks,0);assert.equal(a.items[3].system.ranks,1);
}));
test('Missing language skill: source reads and creation still occur',async()=>withLanguageMocks(async counts=>{
  const a=makeActor({missing:true});const r=await syncCultureLanguagesForActor(a);assert.deepEqual(counts(),{reads:3,logs:1});assert.equal(r.created,1);assert.equal(a.items[2].system.cultureRanks,3);assert.equal(a.items[2].flags.rmu.origin.uuid,'Compendium.rmu.core.Item.s');
}));
