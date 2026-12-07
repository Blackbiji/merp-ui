import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const nativeRoot = process.env.RMU_ROOT;
globalThis.Hooks = {once(){}, on(){}};
globalThis.fetch = async path => {
  const name = String(path).replace(/^\//,'');
  const file = name.startsWith('modules/merp-ui/')
    ? resolve(root,name.slice('modules/merp-ui/'.length))
    : name.startsWith('systems/rmu/') && nativeRoot
      ? resolve(nativeRoot,name.slice('systems/rmu/'.length)) : null;
  if (!file) return {ok:false,status:404};
  try { const json = JSON.parse(await readFile(file,'utf8')); return {ok:true,json:async()=>json}; }
  catch { return {ok:false,status:404}; }
};
const {MERP_LORE,loreSpecializationLabel,patchContext} = await import('../scripts/merp-rmu/lore-selectors.js');
const {loadCreationLabels} = await import('../scripts/merp-rmu/creation-skill-labels.js');
const {pickerOptions,specializationLabel} = await import('../scripts/merp-rmu/skill-picker-specializations.js');
const {loadSharedSkillRegistry} = await import('../scripts/skill-registry.js');
const skills = await loadSharedSkillRegistry();
const fr = await loadCreationLabels('fr',{bilingual:true});
const en = await loadCreationLabels('en',{bilingual:true});
const leaves = nodes => nodes.flatMap(n=>n.children?.length ? leaves(n.children) : n.value === '__merp_custom__' ? [] : [n]);
const snapshot = JSON.stringify(MERP_LORE);
test('regression: Other Dangerous Animals uses the actual picker label, not a stored English string',()=>{
  const skill='Creature Lore', value='Other Dangerous Animals';
  assert.equal(fr.resolveSpec(skill,value),'Autres animaux dangereux');
  assert.equal(fr.resolveSpec('Connaissance des Créatures (Creature Lore)',value),'Autres animaux dangereux');
  assert.equal(en.resolveSpec(skill,value),value);
  assert.equal(fr.resolveSpec('RMU.Skills.Creature Lore.Name',value),'Autres animaux dangereux');
  assert.equal(fr.text('Creature Lore : '+value),'Connaissance des Créatures (Creature Lore) : Autres animaux dangereux');
});
test('every selectable Lore leaf is resolved identically to the hierarchical menu in both languages',()=>{
  let count=0;
  for(const [skill,nodes] of Object.entries(MERP_LORE)){
    const registryKey=skill === 'Religion/Philosophy' ? 'Religion/Philosophy Lore' : skill;
    const entry=skills.byName.get(registryKey.toLowerCase());
    assert.ok(entry,registryKey);
    for(const node of leaves(nodes)){
      count++;
      for(const name of new Set([skill, registryKey, entry.name, entry.name+' ('+registryKey+')'])) {
        assert.equal(fr.resolveSpec(name,node.value),node.fr,name+' '+node.value+' FR');
        assert.equal(en.resolveSpec(name,node.value),node.en,name+' '+node.value+' EN');
      }
    }
  }
  console.log(count+' Lore leaf entries × both languages and name variants');
  assert.equal(JSON.stringify(MERP_LORE),snapshot);
});
test('known aliases are accepted; non-Lore skills, custom inputs and group headings are not silently reclassified',()=>{
  assert.equal(loreSpecializationLabel('Creature Lore','Loups','en'),'Wolves');
  assert.equal(loreSpecializationLabel('Racial Lore','Maison de Durin — Longues-Barbes','en'),'House of Durin — Longbeards');
  assert.equal(loreSpecializationLabel('Creature Lore','Animal Glossary','fr'),null);
  assert.equal(loreSpecializationLabel('Creature Lore','__merp_custom__','fr'),null);
  assert.equal(loreSpecializationLabel('Riding','Other Dangerous Animals','fr'),null);
  assert.equal(loreSpecializationLabel('Creature Lore','Mon sujet personnel — inédit','fr'),null);
  assert.equal(fr.spec('Creature Lore','Mon sujet personnel — inédit'),'Mon sujet personnel — inédit');
});
test('native dialog response remains canonical after preparing a chosen Lore specialization',()=>{
  const raw='Other Dangerous Animals';
  const app={__merpLoreSkill:'Creature Lore',__merpLoreSpec:raw,_response:{specialization:raw}};
  const data={_selectedSkill:{name:'Creature Lore'}};
  patchContext(app,data);
  assert.equal(app._response.specialization,raw);
  assert.equal(app._enteredSpecialization,raw);
  assert.equal(data._options[app._selectedSpecialIndex],raw);
});
test('other curated specialization menus preserve the same bilingual labels',()=>{
  let count=0;
  for(const skill of ['Piloting','Survival','Administration','Trade','Service','Animal Handling','Riding','Culinary','Fabric Craft','Leathercraft','Metalcraft','Stonecraft','Woodcraft','Music','Engineering','Mechanics']){
    for(const value of pickerOptions(skill)){
      count++;
      assert.equal(fr.resolveSpec(skill,value),specializationLabel(skill,value,'fr'),skill+': '+value);
      assert.equal(en.resolveSpec(skill,value),specializationLabel(skill,value,'en'),skill+': '+value);
    }
  }
  console.log(count+' non-Lore picker options × both languages');
  assert.equal(fr.resolveSpec('Piloting','Wagon'),'Chariot');
  assert.equal(en.resolveSpec('Piloting','Wagon'),'Wagon');
  assert.equal(fr.resolveSpec('Piloting','Chariot'),'Char de guerre');
});
