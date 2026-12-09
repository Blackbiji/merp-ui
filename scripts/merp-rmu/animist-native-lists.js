/** Compatibility exports for RC5/RC6 diagnostics. Production uses the generic bridge. */
import {
  sharedBaseDefinitions, allowedSharedNativeReferences, managedBaseSelectionProfession,
  mergeSharedBaseChoices, extendSharedBaseChoices
} from "./native-spell-list-bridge.js";

export function animistReferenceDefinitions(data) {
  return sharedBaseDefinitions(data,"Animist").filter(d=>
    d.sourceProfession==="Druid" && d.realm==="Channeling" && !d.targetName);
}
export function isAnimistSharedDefinition(def) {
  return animistReferenceDefinitions({rmuNativeSpellLists:[def]}).length === 1;
}
export function isMerpAnimistBaseSelection(actor,skill) {
  return managedBaseSelectionProfession(actor,skill)==="Animist";
}
export function allowedAnimistNativeReferences(index,definitions,pack) {
  return new Map([...allowedSharedNativeReferences(index,definitions,pack)]
    .map(([uuid,def])=>[uuid,def.name]));
}
export function mergeAnimistBaseChoices(groups,sourceGroups,allowed,options) {
  return mergeSharedBaseChoices(groups,sourceGroups,allowed,"Animist","Channeling",options);
}
export async function extendAnimistBaseChoices(groups,dialog,skill,lookup) {
  if (!isMerpAnimistBaseSelection(dialog?._actor,skill)) return groups;
  return extendSharedBaseChoices(groups,dialog,skill,lookup);
}
