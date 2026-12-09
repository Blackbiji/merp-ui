import {test} from "node:test";
import assert from "node:assert/strict";
import {hobbySpellReference,sameHobbySkill,attachHobbySpellReference} from "../scripts/merp-rmu/hobby-spell-reference.js";
const uuid="Compendium.rmu-spell-law.spell-lists.Item.fire";
const row={skillCategory:"Spellcasting",skillName:"Base Spell List",specialization:"Fire Law",spellListUuid:uuid,ranks:2};
test("use the native selection UUID, never a free-text label alone",()=>{
 assert.deepEqual(hobbySpellReference({spellList:{name:"Fire Law",_spellListUuid:uuid},spellListUuid:uuid}),{specialization:"Fire Law",spellListUuid:uuid});
 assert.equal(hobbySpellReference({specialization:"Fire Law"}),null);
 assert.equal(hobbySpellReference({spellList:{name:"Fire Law",_spellListUuid:"other"},spellListUuid:uuid}),null);
});
test("UUID disambiguates names and survives localization",()=>{
 assert.ok(sameHobbySkill(row,{...row,specialization:"Loi du Feu"}));
 assert.ok(!sameHobbySkill(row,{...row,spellListUuid:"other"}));
 assert.ok(!sameHobbySkill(row,{...row,skillName:"Open Spell List"}));
 assert.ok(sameHobbySkill(row,{...row,spellListUuid:undefined}));
 assert.ok(sameHobbySkill({skillCategory:"Crafting",skillName:"Cooking"},{skillCategory:"Crafting",skillName:"Cooking"}));
});
test("attach native document reference without copying the list or modifying ranks",()=>{
 const data={type:"skill",system:{cultureRanks:2,other:7}};
 const list=Object.freeze({type:"spell-list",uuid,name:"Fire Law",system:Object.freeze({spells:[]})});
 assert.equal(attachHobbySpellReference(data,row,list),data);
 assert.deepEqual(data.system,{cultureRanks:2,other:7,specialization:"Fire Law",spellListUuid:uuid});
 assert.throws(()=>attachHobbySpellReference({},row,null));
 assert.throws(()=>attachHobbySpellReference({},row,{...list,uuid:"other"}));
 assert.throws(()=>attachHobbySpellReference({},row,{...list,type:"skill"}));
});
