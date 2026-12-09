import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {installMissingSpellTranslations} from "../scripts/merp-rmu/native-spell-i18n.js";

function getProperty(target,key) {
  return key.split(".").reduce((o,k)=>o?.[k],target);
}
function setProperty(target,key,value) {
  const keys=key.split(".");
  let o=target;
  for (const k of keys.slice(0,-1)) o=o[k]??={};
  o[keys.at(-1)]=value;
}
function dictionary(lang="fr") {
  const translations={}, fallback={};
  return {lang,translations,fallback,
    has(key,includeFallback=true) {
      return getProperty(translations,key)!==undefined ||
        (includeFallback && getProperty(fallback,key)!==undefined);
    },
    localize(key) {return getProperty(translations,key)??getProperty(fallback,key)??key;}
  };
}
const catalogue=JSON.parse(readFileSync(new URL("../data/merp-rmu/native-spell-translations.json",import.meta.url),"utf8"));
const fire="RMU.SpellList.Fire Law";
test("existing French dictionary wins; English fallback does not block missing French entries",()=>{
  const i18n=dictionary();
  setProperty(i18n.fallback,fire+".name","Fire Law");
  setProperty(i18n.translations,fire+".spells.Boiling Heat.name","Official translation");
  setProperty(i18n.translations,"RMU.SpellList.Elemental Shields.name","Boucliers Élémentaux");
  const original=JSON.stringify(catalogue);
  const result=installMissingSpellTranslations(i18n,catalogue,setProperty);
  assert.ok(result.added>0);
  assert.equal(i18n.localize(fire+".name"),"Loi du Feu");
  assert.equal(i18n.localize(fire+".spells.Boiling Heat.name"),"Official translation");
  assert.equal(i18n.localize(fire+".spells.Boiling Heat.description"),catalogue.lists["Fire Law"].fr.spells["Boiling Heat"].description);
  assert.equal(i18n.localize("RMU.SpellList.Elemental Shields.name"),"Boucliers Élémentaux");
  assert.equal(JSON.stringify(catalogue),original);
  assert.equal(installMissingSpellTranslations(i18n,catalogue,setProperty).added,0);
});
test("no change in English; missing and blank values are ignored",()=>{
 const en=dictionary("en");
 assert.deepEqual(installMissingSpellTranslations(en,catalogue,setProperty),{added:0,preserved:0});
 assert.deepEqual(en.translations,{});
 const fr=dictionary();
 assert.deepEqual(installMissingSpellTranslations(fr,{lists:{Example:{fr:{name:" ",spells:{X:{name:null,description:""}}}}}},setProperty),{added:0,preserved:0});
 assert.deepEqual(fr.translations,{});
});

test("untranslated French identity labels are repaired, genuine translations remain",()=>{
 const fr=dictionary();
 const muscle="RMU.SpellList.Muscle Mastery.name";
 setProperty(fr.translations,muscle,"Muscle Mastery");
 setProperty(fr.translations,"RMU.SpellList.Starlights.name","Traduction déjà fournie");
 installMissingSpellTranslations(fr,catalogue,setProperty);
 assert.equal(fr.localize(muscle),"Maîtrise des Muscles");
 assert.equal(fr.localize("RMU.SpellList.Starlights.name"),"Traduction déjà fournie");
 assert.equal(fr.localize("RMU.SpellList.Far Voice.name"),"Voix Lointaine");
 assert.equal(fr.localize("RMU.SpellList.Dispelling Ways.name"),"Voies de la Dissipation");
});
