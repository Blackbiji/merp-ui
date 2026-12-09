/**
 * Temporary RMU 1.5.x selection bridge for the MERP Animist.
 * The five shared Druid lists are unchanged official documents. Only a
 * transient lookup profession is substituted; the Actor and packs are
 * never renamed, rewritten or copied. Remove when RMU supports shared lists.
 */
import { canonicalEmbeddedSpellProfessionName } from "./spell-profession-identity.js";
import { loadMerpRmuData } from "./json-loader.js";

const PACK = "rmu-spell-law.spell-lists";
export function animistReferenceDefinitions(data) {
  return (data?.rmuNativeSpellLists ?? []).filter(d =>
    d.targetProfession === "Animist" && d.sourceProfession === "Druid" &&
    d.realm === "Channeling" && !d.targetName &&
    (!d.targetListType || d.targetListType === "Base"));
}
export function isAnimistSharedDefinition(def) {
  return animistReferenceDefinitions({rmuNativeSpellLists:[def]}).length === 1;
}
export function isMerpAnimistBaseSelection(actor,skill) {
  const item = [...(actor?.items ?? [])].find(i => i.type === "profession");
  return canonicalEmbeddedSpellProfessionName(item) === "Animist" &&
    skill?.category === "Spellcasting" && ["Base", "Base Spell List"].includes(skill?.name);
}
export function allowedAnimistNativeReferences(index,definitions,pack=PACK) {
  const names = new Set(definitions.map(d=>d.name));
  const result = new Map();
  for (const name of names) {
    const matches = [...index].filter(e => e.name === name && e.type === "spell-list" &&
      e.system?.profession === "Druid" && e.system?.realms === "Channeling" &&
      e.system?.listType === "Base");
    if (matches.length !== 1 || !matches[0]._id) continue;
    result.set(`Compendium.${pack}.Item.${matches[0]._id}`,name);
  }
  return result;
}
const uuidOf = entry => entry?._spellListUuid ?? entry?.uuid;
export function mergeAnimistBaseChoices(groups,druidGroups,allowed,{legacyOrigin=()=>null}={}) {
  const choices = new Map();
  let template;
  for (const group of druidGroups ?? []) {
    for (const entry of group.spellLists ?? []) {
      const uuid = uuidOf(entry);
      if (!allowed.has(uuid) || choices.has(uuid)) continue;
      choices.set(uuid,{...entry});
      template ??= group;
    }
  }
  if (!choices.size) return groups;
  const result = (groups ?? []).map(group => ({...group,spellLists:[...(group.spellLists ?? [])]}));
  // Hide duplicate local mirrors only if the corresponding original is
  // actually available. Existing learned skills keep their original UUID.
  for (const group of result) {
    group.spellLists = group.spellLists.filter(entry => {
      const uuid = uuidOf(entry);
      return !choices.has(uuid) && !choices.has(legacyOrigin(uuid));
    });
  }
  let target = result.find(g=>g.profession === "Animist" && g.realms === "Channeling")
    ?? result.find(g=>g.groupName === "Channeling Animist");
  if (!target) {
    target = {...template,profession:"Animist",realms:"Channeling",groupName:"Channeling Animist",spellLists:[]};
    result.push(target);
  }
  target.spellLists.push(...choices.values());
  target.spellLists.sort((a,b)=>String(a._label??a.name??"").localeCompare(String(b._label??b.name??"")));
  return result;
}

/** All eligibility decisions, including realm and held-list limits, are
 * delegated to the RMU lookup with an in-memory profession identity. */
export async function extendAnimistBaseChoices(groups,dialog,skill,lookup) {
  const actor = dialog?._actor;
  if (!isMerpAnimistBaseSelection(actor,skill)) return groups;
  const pack = game.packs.get(PACK);
  if (!pack || !game.modules?.get("rmu-spell-law")?.active) return groups;
  const profession = actor.system?._profession;
  if (!profession) return groups;
  const data = await loadMerpRmuData();
  const index = await pack.getIndex({fields:["name","type","system.profession","system.realms","system.listType"]});
  const allowed = allowedAnimistNativeReferences(index,animistReferenceDefinitions(data),pack.collection);
  if (!allowed.size) return groups;
  const view = {...(profession.toObject?.() ?? profession),name:"Druid",profession:"Druid",
    realms:profession.realms,spellCastingGroup:profession.spellCastingGroup,
    numberOfBaseLists:profession.numberOfBaseLists};
  const sourceGroups = await lookup(view);
  return mergeAnimistBaseChoices(groups,sourceGroups,allowed,{
    legacyOrigin(uuid) {
      if (!String(uuid??"").startsWith("Item.")) return null;
      const item=game.items?.get?.(uuid.slice(5));
      const flags=item?.flags?.["merp-ui"];
      return flags?.nativeRMU === true && flags?.source?.type === "rmu-native-spell-list" &&
        flags?.key?.startsWith("animist-") ? flags.source.reference : null;
    }
  });
}
