import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {localizeAlchemistSpellOptions, localizeAlchemistSpellGroup, canonicalSpellProfessionNameForKey, canonicalEmbeddedSpellProfessionName, embeddedSpellProfessionNamePatch} from "../scripts/merp-rmu/spell-profession-identity.js";
import {actorProfessionTechnicalName} from "../scripts/merp-rmu/creation-rules.js";
import {registerCreationRestrictionHooks} from "../scripts/merp-rmu/creation-adapter.js";

const managed = (key,name,other={}) => ({type:"profession",name,flags:{"merp-ui":{compendiumSourceKey:key}},...other});

test("French native spell professions use the exact list-owner name in persisted Item.name",()=>{
  for (const [key,fr,en] of [["magician","Magicien","Magician"],["animist","Animiste","Animist"],["alchemist","Alchimiste","Alchemist"],["bard","Barde","Bard"],["seer","Devin","Seer"],["astrologer","Astrologue","Astrologer"]]) {
    const item=managed(key,fr,{system:{profession:"incorrect derived value"}});
    assert.deepEqual(embeddedSpellProfessionNamePatch(item),{name:en});
    assert.equal(actorProfessionTechnicalName({items:[item]}),en);
    assert.equal(embeddedSpellProfessionNamePatch(managed(key,en)),null);
  }
});
test("MERP custom spell-list owner identity is stable in either locale",()=>{
  for (const [key,label,owner] of [["ranger","Ranger","Rôdeur"],["lay-healer","Lay Healer","Soigneur"],["sorcerer","Sorcerer","Sorcier"],["drughan","Drughan","Drughân"],["razak-zinul","Razak-Zinul","Razak-zinul"],["honnin-priest","Honnin Priest (Ônu)","Honnin Priest"]]) {
    assert.equal(canonicalEmbeddedSpellProfessionName(managed(key,label)),owner);
  }
});
test("all configured native and custom list owners have matching canonical names",()=>{
  const read=p=>JSON.parse(readFileSync(new URL("../"+p,import.meta.url),"utf8"));
  const catalog=read("data/merp-rmu/khazad.json");
  const ownerByKey={Animist:"animist",Magician:"magician","Rôdeur":"ranger",Bard:"bard",Kekhavra:"kekhavra",Soigneur:"lay-healer",Sorcier:"sorcerer",Vracara:"vracara",Wegech:"wegech","Drughân":"drughan",Herutano:"herutano","Honnin Priest":"honnin-priest"};
  for(const entry of catalog.rmuNativeSpellLists) assert.equal(canonicalSpellProfessionNameForKey(ownerByKey[entry.targetProfession]),entry.targetProfession);
});
test("do not rename unknown, unrelated, or player-customised Items",()=>{
  assert.equal(embeddedSpellProfessionNamePatch({type:"profession",name:"Magicien"}),null);
  assert.equal(embeddedSpellProfessionNamePatch(managed("magician","My own Magician")),null);
  assert.equal(embeddedSpellProfessionNamePatch({...managed("magician","Magicien"),type:"skill"}),null);
  assert.deepEqual(embeddedSpellProfessionNamePatch(managed("fighter","Guerrier")),{name:"Fighter"});
  assert.deepEqual(embeddedSpellProfessionNamePatch({type:"profession",name:"Magicien",_stats:{compendiumSource:"Compendium.merp-ui.merp-rmu-professions.Item.abc"}}),{name:"Magician"});
});
test("preCreate fixes only the embedded name before persistence",()=>{
  const handlers=[];
  globalThis.Hooks={on:(hook,fn)=>{if(hook==="preCreateItem")handlers.push(fn);}};
  try {
    registerCreationRestrictionHooks();
    const item=managed("magician","Magicien",{parent:{documentName:"Actor"},updateSource(patch){Object.assign(this,patch);}});
    handlers[0](item);
    assert.equal(item.name,"Magician");
    assert.equal(item.system,undefined);
    const world=managed("magician","Magicien",{updateSource(){throw Error("must not update");}});
    handlers[0](world);
    assert.equal(world.name,"Magicien");
  } finally {delete globalThis.Hooks;}
});

test("Alchemist spell group is translated only for French display without altering owner or UUID",()=>{
  const original={profession:"Alchemist",realms:"Essence",groupName:"Essence Alchemist",spellLists:[{name:"Example",_spellListUuid:"Compendium.example.Item.abc"}]};
  assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"fr"),{...original,groupName:"Essence Alchimiste"});
  assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"en"),original);
  const unrelated={...original,profession:"Bard",groupName:"Essence Bard"};
  assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(unrelated),"fr"),unrelated);
});

test("rendered Alchemist caption is French without changing explicit or implicit option values",()=>{
  const option=(text,value)=>{
    const attrs=new Map(value===undefined?[]:[["value",value]]);
    return {textContent:text,get label(){return attrs.get("label")??this.textContent;},set label(v){attrs.set("label",v);},get value(){return attrs.get("value")??this.textContent;},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
  };
  const a=option("Essence Alchemist","3"),b=option("Essence Alchemist"),c=option("Essence Barde","4");
  const root={querySelectorAll:()=>[a,b,c]};
  assert.equal(localizeAlchemistSpellOptions(root,"en"),0);
  assert.equal(localizeAlchemistSpellOptions(root,"fr"),2);
  assert.equal(a.textContent,"Essence Alchimiste");
  assert.equal(a.value,"3");
  assert.equal(b.textContent,"Essence Alchimiste");
  assert.equal(b.value,"Essence Alchemist");
  assert.equal(c.textContent,"Essence Barde");
  assert.equal(localizeAlchemistSpellOptions(root,"fr"),0);
});

test("Animist group is French only and preserves technical owner, realm, UUID and option values",()=>{
  const original={profession:"Animist",realms:"Channeling",groupName:"Channeling Animist",spellLists:[{name:"Animal Mastery",_spellListUuid:"Compendium.example.Item.abc"}]};
  assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"fr"),{...original,groupName:"Channeling Animiste"});
  assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"en"),original);
  const a={textContent:"Channeling Animist",value:"5",hasAttribute:k=>k==="value"};
  const attrs=new Map([["label","Channeling Animist"]]);
  const b={textContent:"unused",get label(){return attrs.get("label")},set label(v){attrs.set("label",v)},get value(){return attrs.get("value")??this.textContent},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
  const root={querySelectorAll:()=>[a,b]};
  assert.equal(localizeAlchemistSpellOptions(root,"en"),0);
  assert.equal(localizeAlchemistSpellOptions(root,"fr"),2);
  assert.equal(a.textContent,"Channeling Animiste");
  assert.equal(a.value,"5");
  assert.equal(b.label,"Channeling Animiste");
  assert.equal(b.value,"unused");
  assert.equal(localizeAlchemistSpellOptions(root,"fr"),0);
});

test("Animist French caption works with translated realms, bare names, missing metadata and optgroups",()=>{
  for (const caption of ["Animist","Théurgie Animist","Canalisation Animist","Channeling Animist","Théurgie — Animist","Animist (Base)"]) {
    const translated=caption.replace("Animist","Animiste");
    const original={groupName:caption,spellLists:[{name:"Example",_spellListUuid:"Compendium.example.Item.abc"}]};
    assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"fr"),{...original,groupName:translated});
    assert.deepEqual(localizeAlchemistSpellGroup(structuredClone(original),"en"),original);
    const attrs=new Map();
    const option={tagName:"OPTION",textContent:caption,get value(){return attrs.get("value")??this.textContent},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
    assert.equal(localizeAlchemistSpellOptions({querySelectorAll:()=>[option]},"fr"),1);
    assert.equal(option.textContent,translated);
    assert.equal(option.value,caption);
  }
  const attrs=new Map([["label","Théurgie Animist"]]);
  const optgroup={tagName:"OPTGROUP",get label(){return attrs.get("label")},set label(v){attrs.set("label",v)},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
  assert.equal(localizeAlchemistSpellOptions({querySelectorAll:()=>[optgroup]},"fr"),1);
  assert.equal(optgroup.label,"Théurgie Animiste");assert.equal(attrs.has("value"),false);
  assert.equal(localizeAlchemistSpellGroup({profession:"Animist",realms:"Théurgie",groupName:"Théurgie Animist"},"fr").groupName,"Théurgie Animiste");
  assert.equal(localizeAlchemistSpellGroup({groupName:"Animist's Ways"},"fr").groupName,"Animist's Ways");
});
