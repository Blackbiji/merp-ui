import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {animistReferenceDefinitions,isAnimistSharedDefinition,isMerpAnimistBaseSelection,allowedAnimistNativeReferences,mergeAnimistBaseChoices,extendAnimistBaseChoices} from "../scripts/merp-rmu/animist-native-lists.js";

const catalogue=JSON.parse(readFileSync(new URL("../data/merp-rmu/khazad.json",import.meta.url),"utf8"));
const definitions=animistReferenceDefinitions(catalogue);
const pack="rmu-spell-law.spell-lists";
const names=["Animal Mastery","Herb Mastery","Nature's Lore","Nature's Protection","Plant Mastery"];
const entry=(name,i,overrides={})=>({_id:String(i),type:"spell-list",name,system:{profession:"Druid",realms:"Channeling",listType:"Base",...overrides}});
const index=[...names.map((n,i)=>entry(n,i)),entry("Nature's Wrath",6),entry("Animal Mastery",7,{profession:"Other"})];
const uuid=i=>`Compendium.${pack}.Item.${i}`;
const allowed=allowedAnimistNativeReferences(index,definitions);
// RMU 1.5.15 passes the selector category name, not the embedded skill name.
const base={category:"Spellcasting",name:"Base"};
const actor={items:[{type:"profession",name:"Animist",flags:{"merp-ui":{key:"animist"}}}],system:{realm:"Channeling",_profession:{profession:"Animist",name:"Animist",realms:"Channeling",spellCastingGroup:"Pure",numberOfBaseLists:6}}};
const list=(name,id)=>({name,_label:name,_spellListUuid:id});
const movement=list("Nature's Movement/Senses","Compendium.merp-ui.merp-rmu-spell-lists.Item.abcdef");
const source={profession:"Druid",realms:"Channeling",groupName:"Channeling Druid",spellLists:index.map(e=>list(e.name,uuid(e._id)))};
const own={profession:"Animist",realms:"Channeling",groupName:"Channeling Animist",spellLists:[movement]};
test("exactly the five existing MERP catalogue mappings are eligible",()=>{
 assert.deepEqual(definitions.map(d=>d.name).sort(),[...names].sort());
 assert.equal(allowed.size,5);
 assert.ok(!allowed.has(uuid(6)));
 assert.ok(!allowed.has(uuid(7)));
 assert.equal(allowedAnimistNativeReferences([...index,entry("Animal Mastery",8)],definitions).size,4);
 assert.ok(definitions.every(isAnimistSharedDefinition));
 assert.ok(!isAnimistSharedDefinition({name:"Nature's Wrath",sourceProfession:"Druid",targetProfession:"Honnin Priest",realm:"Channeling"}));
});
test("only managed Animist base-list selection activates the bridge",()=>{
 assert.ok(isMerpAnimistBaseSelection(actor,base));
 assert.ok(isMerpAnimistBaseSelection(actor,{...base,name:"Base Spell List"}));
 for (const name of ["Open","Closed","Restricted","Open Spell List","Closed Spell List","Restricted Spell List"]) {
   assert.ok(!isMerpAnimistBaseSelection(actor,{...base,name}));
 }
 assert.ok(!isMerpAnimistBaseSelection(actor,{...base,category:"Other"}));
 assert.ok(!isMerpAnimistBaseSelection({items:[{type:"profession",name:"Animist"}]},base));
 assert.ok(!isMerpAnimistBaseSelection({items:[{type:"profession",name:"Druid"}]},base));
});
test("five original UUIDs and the distinct MERP list, no source changes or Wrath",()=>{
 const before=JSON.stringify([own,source]);
 const out=mergeAnimistBaseChoices([own],[source],allowed);
 assert.equal(out.length,1);
 assert.equal(out[0].spellLists.length,6);
 assert.equal(out[0].profession,"Animist");
 assert.deepEqual(new Set(out[0].spellLists.map(x=>x._spellListUuid)),new Set([movement._spellListUuid,...allowed.keys()]));
 assert.equal(JSON.stringify([own,source]),before);
});
test("respect native eligibility subset and hide only mirrors with available original",()=>{
 const mirror=list("Maîtrise des Animaux","Item.legacy");
 const other=list("Other","Item.other");
 const ownLegacy={...own,spellLists:[movement,mirror,other]};
 const out=mergeAnimistBaseChoices([ownLegacy],[{...source,spellLists:[source.spellLists[0]]}],allowed,{legacyOrigin:id=>id==="Item.legacy"?uuid(0):null});
 assert.deepEqual(new Set(out[0].spellLists.map(x=>x._spellListUuid)),new Set([movement._spellListUuid,other._spellListUuid,uuid(0)]));
 const original=[ownLegacy];
 assert.equal(mergeAnimistBaseChoices(original,[],allowed),original);
});
test("lookup uses a transient identity and keeps actual actor and list data untouched",async()=>{
 const originalFetch=globalThis.fetch;
 const originalGame=globalThis.game;
 globalThis.fetch=async()=>({ok:true,json:async()=>structuredClone(catalogue)});
 globalThis.game={packs:new Map([[pack,{collection:pack,getIndex:async()=>index}]]),modules:new Map([["rmu-spell-law",{active:true}]]),items:new Map()};
 try{
  const snapshot=JSON.stringify(actor);
  const out=await extendAnimistBaseChoices([own],{_actor:actor},base,async view=>{
   assert.equal(view.profession,"Druid");
   assert.equal(view.name,"Druid");
   assert.equal(view.numberOfBaseLists,6);
   assert.equal(view.realms,"Channeling");
   assert.notEqual(view,actor.system._profession);
   return [source];
  });
  assert.equal(out[0].spellLists.length,6);
  assert.equal(JSON.stringify(actor),snapshot);
  globalThis.game.modules.get("rmu-spell-law").active=false;
  const noPack=[own];
  assert.equal(await extendAnimistBaseChoices(noPack,{_actor:actor},base,()=>{throw Error("must not query")}),noPack);
 }finally{globalThis.fetch=originalFetch;globalThis.game=originalGame;}
});

import {isSharedBaseDefinition,sharedBaseDefinitions,matchingNativeBaseEntry,allowedSharedNativeReferences,managedBaseSelectionProfession,mergeSharedBaseChoices,extendSharedBaseChoices} from "../scripts/merp-rmu/native-spell-list-bridge.js";

test("catalogue drives sharing without profession-specific exceptions",()=>{
 const defs=sharedBaseDefinitions(catalogue);
 assert.equal(defs.filter(d=>d.targetProfession==="Animist").length,5);
 assert.equal(defs.filter(d=>d.targetProfession==="Rôdeur").length,3);
 assert.equal(defs.filter(d=>d.targetProfession==="Drughân").length,5);
 assert.equal(defs.filter(d=>d.targetProfession==="Honnin Priest").length,3);
 assert.equal(defs.filter(d=>d.targetProfession==="Soigneur").length,4);
 assert.ok(!defs.some(d=>d.targetProfession==="Magician"||d.targetProfession==="Bard"));
 assert.ok(!defs.some(d=>d.key==="herutano-meditative-healing"||d.key==="ranger-path-mastery"));
 assert.ok(!isSharedBaseDefinition({name:"Blood Law",targetProfession:"Vracara",realm:"Channeling,Mentalism"}));
 const def=defs.find(d=>d.key==="drughan-nature-s-protection");
 assert.equal(matchingNativeBaseEntry(index,def)._id,"3");
 const hybrid=defs.find(d=>d.key==="kekhavra-communal-ways");
 assert.equal(matchingNativeBaseEntry([entry("Communal Ways",12,{profession:"Cleric"})],hybrid),null);
 assert.equal(matchingNativeBaseEntry([entry("Communal Ways",12,{profession:"Cleric",realms:hybrid.realm,listType:"Closed"})],hybrid),null);
 assert.equal(matchingNativeBaseEntry([entry("Communal Ways",12,{profession:"Cleric",realms:hybrid.realm}),entry("Communal Ways",13,{profession:"Cleric",realms:hybrid.realm})],hybrid),null);
});
test("generic bridge retains native eligibility and legacy mirrors only hidden for matching definitions",async()=>{
 const originalFetch=globalThis.fetch, originalGame=globalThis.game;
 globalThis.fetch=async()=>({ok:true,json:async()=>structuredClone(catalogue)});
 const native=entry("Animal Mastery",0);
 const mirrorFlags={nativeRMU:true,key:"honnin-animal-mastery",source:{type:"rmu-native-spell-list",reference:uuid(0)}};
 globalThis.game={packs:new Map([[pack,{collection:pack,getIndex:async()=>index}]]),modules:new Map([["rmu-spell-law",{active:true}]]),items:new Map([["mirror",{flags:{"merp-ui":mirrorFlags}}],["other",{flags:{"merp-ui":{...mirrorFlags,key:"drughan-animal-mastery"}}}]])};
 const target="Honnin Priest";
 const honnin={items:[{type:"profession",name:target,flags:{"merp-ui":{key:"honnin-priest"}}}],system:{realm:"Channeling",_profession:{name:target,profession:target,realms:"Channeling",spellCastingGroup:"Pure",numberOfBaseLists:6}}};
 const group={profession:target,realms:"Channeling",groupName:"Channeling "+target,spellLists:[list("legacy","Item.mirror"),list("other","Item.other"),list("MERP custom","Item.custom")]};
 const unrelated={...source,spellLists:[list("unrelated",uuid(0))]};
 try {
   assert.equal(managedBaseSelectionProfession(honnin,base),target);
   const before=JSON.stringify([honnin,group,unrelated]);
   const out=await extendSharedBaseChoices([group,unrelated],{_actor:honnin},base,async view=>{
     assert.equal(view.profession,"Druid");
     assert.equal(view.numberOfBaseLists,6);
     return [source];
   });
   assert.deepEqual(new Set(out[0].spellLists.map(x=>x._spellListUuid)),new Set(["Item.other","Item.custom",uuid(0),uuid(1),uuid(2)]));
   assert.deepEqual(out[1],unrelated);
   assert.equal(JSON.stringify([honnin,group,unrelated]),before);
   const original=[group];
   assert.equal(await extendSharedBaseChoices(original,{_actor:honnin},{...base,name:"Closed"},()=>{throw Error("not called")}),original);
   assert.equal(await extendSharedBaseChoices(original,{_actor:honnin},base,async()=>[]),original);
 }finally{globalThis.fetch=originalFetch;globalThis.game=originalGame;}
});
test("multiple native owners are combined only through their allowed UUIDs",()=>{
 const defs=[{key:"a",name:"Animal Mastery",sourceProfession:"Druid",targetProfession:"Example",realm:"Channeling"},{key:"b",name:"Communal Ways",sourceProfession:"Cleric",targetProfession:"Example",realm:"Channeling"}];
 const nativeIndex=[...index,entry("Communal Ways",9,{profession:"Cleric"})];
 const refs=allowedSharedNativeReferences(nativeIndex,defs);
 const out=mergeSharedBaseChoices([],[source,{profession:"Cleric",realms:"Channeling",spellLists:[list("Communal Ways",uuid(9)),list("extra",uuid(11))]}],refs,"Example","Channeling");
 assert.equal(out[0].profession,"Example");
 assert.deepEqual(new Set(out[0].spellLists.map(x=>x._spellListUuid)),new Set([uuid(0),uuid(9)]));
});
