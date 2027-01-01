/**
 * Temporary RMU 1.5.x bridge for catalogue-declared shared Base lists.
 * Only ownership may differ: original UUID, name, realm and list type stay
 * intact. Renamed or mechanically reclassified lists use the existing
 * adaptation path until RMU supports explicit shared-list metadata.
 */
import { canonicalEmbeddedSpellProfessionName, isCanonicalMerpSpellProfessionName } from "./spell-profession-identity.js";
import { loadMerpRmuData, loadModuleJson } from "./json-loader.js";
import { preferSeerBaseLists } from "./seer-base-policy.js";

const PACK = "rmu-spell-law.spell-lists";
const INDEX_FIELDS = ["name","type","system.profession","system.realms","system.listType"];
const uuidOf = entry => entry?._spellListUuid ?? entry?.uuid;
const RANGER_CONFIG = "data/merp-rmu/ranger-native-spell-lists.json";
const SEER_CONFIG = "data/merp-rmu/seer-base-policy.json";

// Reference-only source additions; deliberately not passed to world-item
// materializers. The official Spell Law documents remain canonical.
export function withRangerReferences(data, config) {
  const defs = config?.rmuNativeSpellLists;
  if (config?.schemaVersion !== 1 || !Array.isArray(defs) || defs.length !== 5 ||
      new Set(defs.map(d => d.sourceId)).size !== 5 || new Set(defs.map(d => d.key)).size !== 5 ||
      defs.some(d => d.sourceProfession !== "Ranger" || d.targetProfession !== "Rôdeur" ||
        d.realm !== "Channeling" || d.targetListType !== "Base" || !d.name || !d.sourceId) ||
      !config.customBase?.uuid || !config.excludedNativeBase?.uuid) throw Error("Invalid Ranger reference catalogue");
  const keys = new Set(defs.map(d => d.key));
  return {...data, rmuNativeSpellLists:[...(data?.rmuNativeSpellLists ?? []).filter(d=>!keys.has(d.key)), ...defs], rangerBasePolicy:config};
}
async function loadSharedBaseData() {
  const [data, config] = await Promise.all([
    loadMerpRmuData({ readOnly: true }),
    loadModuleJson(RANGER_CONFIG, { readOnly: true })
  ]);
  return withRangerReferences(data,config);
}

// Cosmetic aliases only: letter case and whitespace are not changes to a list.
const cosmeticName = name => String(name ?? "").normalize("NFC").toLowerCase().replace(/\s+/gu,"");

export function isSharedBaseDefinition(def) {
  return !!(def?.name && def.sourceProfession && def.targetProfession && def.realm &&
    def.sourceProfession !== def.targetProfession &&
    (!def.targetName || cosmeticName(def.targetName) === cosmeticName(def.name)) &&
    (!def.targetListType || def.targetListType === "Base"));
}
export function sharedBaseDefinitions(data, target) {
  return (data?.rmuNativeSpellLists ?? []).filter(d =>
    isSharedBaseDefinition(d) && (!target || d.targetProfession === target));
}
export function matchingNativeBaseEntry(index, def) {
  if (!isSharedBaseDefinition(def)) return null;
  const matches = [...index].filter(e => e.name === def.name && e.type === "spell-list" &&
    e.system?.profession === def.sourceProfession && e.system?.realms === def.realm &&
    e.system?.listType === "Base" && (!def.sourceId || e._id === def.sourceId));
  return matches.length === 1 && matches[0]._id ? matches[0] : null;
}
export function allowedSharedNativeReferences(index, definitions, pack=PACK) {
  const result = new Map();
  for (const def of definitions) {
    const hit = matchingNativeBaseEntry(index,def);
    if (hit) result.set(`Compendium.${pack}.Item.${hit._id}`,def);
  }
  return result;
}
export function managedBaseSelectionProfession(actor,skill) {
  if (skill?.category !== "Spellcasting" || !["Base","Base Spell List"].includes(skill?.name))
    return null;
  const item = [...(actor?.items ?? [])].find(i => i.type === "profession");
  return canonicalEmbeddedSpellProfessionName(item);
}
export function mergeSharedBaseChoices(groups,sourceGroups,allowed,target,realm,{legacyOrigin=()=>null}={}) {
  const choices = new Map();
  let template;
  for (const group of sourceGroups ?? []) {
    for (const entry of group.spellLists ?? []) {
      const uuid = uuidOf(entry);
      if (!allowed.has(uuid) || choices.has(uuid)) continue;
      choices.set(uuid,{...entry});
      template ??= group;
    }
  }
  if (!choices.size) return groups;
  const result = (groups ?? []).map(group => ({...group,spellLists:[...(group.spellLists ?? [])]}));
  const isTarget = g => (g.profession === target && g.realms === realm) ||
    g.groupName === `${realm} ${target}`;
  // Never remove a distinct adaptation or an existing learned skill. Only
  // hide a duplicate selector entry if its original is currently eligible.
  for (const group of result.filter(isTarget)) {
    group.spellLists = group.spellLists.filter(entry => {
      const uuid = uuidOf(entry);
      return !choices.has(uuid) && !choices.has(legacyOrigin(uuid));
    });
  }
  let targetGroup = result.find(isTarget);
  if (!targetGroup) {
    targetGroup = {...template,profession:target,realms:realm,
      groupName:`${realm} ${target}`,spellLists:[]};
    result.push(targetGroup);
  }
  targetGroup.spellLists.push(...choices.values());
  targetGroup.spellLists.sort((a,b)=>String(a._label??a.name??"").localeCompare(String(b._label??b.name??"")));
  return result;
}

/** RMU remains responsible for realm, aspect and held-list eligibility.
 * Each native owner gets a separate in-memory lookup using the target's
 * mechanical profile. Neither the Actor nor the source Items are edited.
 */
export async function extendSharedBaseChoices(groups,dialog,skill,lookup) {
  const actor = dialog?._actor;
  const target = managedBaseSelectionProfession(actor,skill);
  if (!target) return groups;
  const pack = game.packs.get(PACK);
  if (!pack || !game.modules?.get("rmu-spell-law")?.active) return groups;
  const profession = actor.system?._profession;
  if (!profession || !profession.realms) return groups;
  const data = await loadSharedBaseData();
  const definitions = sharedBaseDefinitions(data,target).filter(d=>d.realm===profession.realms);
  if (!definitions.length) return groups;
  const index = await pack.getIndex({fields:INDEX_FIELDS});
  const allowed = allowedSharedNativeReferences(index,definitions,pack.collection);
  if (!allowed.size) return groups;
  const sources = new Map();
  for (const [uuid,def] of allowed) {
    if (!sources.has(def.sourceProfession)) sources.set(def.sourceProfession,new Set());
    sources.get(def.sourceProfession).add(uuid);
  }
  const eligibleGroups = [];
  for (const [source,uuids] of sources) {
    const view = {...(profession.toObject?.() ?? profession),name:source,profession:source,
      realms:profession.realms,spellCastingGroup:profession.spellCastingGroup,
      numberOfBaseLists:profession.numberOfBaseLists};
    try {
      const native = await lookup(view);
      for (const group of native ?? []) {
        const spellLists = (group.spellLists ?? []).filter(e=>uuids.has(uuidOf(e)));
        if (spellLists.length) eligibleGroups.push({...group,spellLists});
      }
    } catch (error) {
      console.warn("merp-ui | Shared Base list lookup failed",target,source,error);
    }
  }
  return mergeSharedBaseChoices(groups,eligibleGroups,allowed,target,profession.realms,{
    legacyOrigin(uuid) {
      if (!String(uuid??"").startsWith("Item.")) return null;
      const item=game.items?.get?.(uuid.slice(5));
      const flags=item?.flags?.["merp-ui"];
      if (flags?.nativeRMU !== true || flags?.source?.type !== "rmu-native-spell-list") return null;
      const origin=flags.source.reference;
      return allowed.get(origin)?.key === flags.key ? origin : null;
    }
  });
}

/** A MERP actor may only select restricted Base lists belonging to a MERP
 * profession. Remap already eligible, unchanged official source choices using
 * the same catalogue; never query RMU for additional Restricted eligibility.
 * Keep profession-less categories (e.g. Evil) in RMU's hands. Arcane is
 * excluded in all spell selectors for managed MERP actors.
 */
export function filterMerpSpellChoices(groups,actor,skill,data,index,pack=PACK) {
  if (!Array.isArray(groups) || skill?.category !== "Spellcasting") return groups;
  const item=[...(actor?.items ?? [])].find(i=>i.type==="profession");
  const target=canonicalEmbeddedSpellProfessionName(item);
  if (!target) return groups;
  const isArcane=g=>String(g?.realms??"").split(",").some(r=>r.trim().toLowerCase()==="arcane");
  const permitted=groups.filter(g=>!isArcane(g));
  if (target === "Rôdeur" && ["Base","Base Spell List"].includes(skill.name) && data?.rangerBasePolicy) {
    const excluded = data.rangerBasePolicy.excludedNativeBase.uuid;
    // A legacy learner may still edit their existing selection. No Actor,
    // source Item, or previously acquired rank is changed by this filter.
    const held = [...(actor?.items ?? [])].some(i=>i.type==="skill" &&
      [i.system?.spellListUuid,i.system?._spellListUuid].includes(excluded));
    if (!held) return permitted.map(g=>({...g,spellLists:(g.spellLists??[]).filter(e=>uuidOf(e)!==excluded)})).filter(g=>g.spellLists.length);
  }
  if (target === "Seer" && ["Base","Base Spell List"].includes(skill.name) && data?.seerBasePolicy) {
    return preferSeerBaseLists(permitted,actor,data.seerBasePolicy);
  }
  if (!["Restricted","Restricted Spell List"].includes(skill.name)) return permitted;
  const defs=sharedBaseDefinitions(data);
  const routes=new Map();
  for (const def of defs) {
    const hit=matchingNativeBaseEntry(index,def);
    if (!hit || !isCanonicalMerpSpellProfessionName(def.targetProfession)) continue;
    const uuid=`Compendium.${pack}.Item.${hit._id}`;
    if (!routes.has(uuid)) routes.set(uuid,[]);
    routes.get(uuid).push(def);
  }
  const own=new Set([...routes].filter(([,ds])=>ds.some(d=>d.targetProfession===target)).map(([uuid])=>uuid));
  const result=[];
  // Clone only selector records, not documents. Keep existing MERP groups,
  // but do not expose one of the actor's shared Base choices as Restricted.
  for (const group of permitted) {
    if (group.profession && !isCanonicalMerpSpellProfessionName(group.profession)) continue;
    const spellLists=(group.spellLists??[]).filter(e=>!own.has(uuidOf(e)));
    if (spellLists.length) result.push({...group,spellLists:[...spellLists]});
  }
  for (const group of permitted) {
    if (!group.profession || isCanonicalMerpSpellProfessionName(group.profession)) continue;
    for (const entry of group.spellLists??[]) {
      const uuid=uuidOf(entry);
      if (own.has(uuid)) continue;
      for (const def of routes.get(uuid)??[]) {
        if (def.sourceProfession!==group.profession || def.realm!==group.realms) continue;
        let dest=result.find(g=>g.profession===def.targetProfession && g.realms===def.realm);
        if (!dest) {
          dest={...group,profession:def.targetProfession,realms:def.realm,
            groupName:`${def.realm} ${def.targetProfession}`,spellLists:[]};
          result.push(dest);
        }
        if (!dest.spellLists.some(e=>uuidOf(e)===uuid)) dest.spellLists.push({...entry});
      }
    }
  }
  return result;
}

export async function applyMerpSpellChoicePolicy(groups,actor,skill) {
  if (!Array.isArray(groups) || skill?.category!=="Spellcasting") return groups;
  const item=[...(actor?.items??[])].find(i=>i.type==="profession");
  if (!canonicalEmbeddedSpellProfessionName(item)) return groups;
  if (!["Restricted","Restricted Spell List"].includes(skill.name)) {
    const target=canonicalEmbeddedSpellProfessionName(item);
    let data=null;
    if (["Base","Base Spell List"].includes(skill.name)) {
      if (target==="Rôdeur") data=withRangerReferences({},await loadModuleJson(RANGER_CONFIG,{readOnly:true}));
      else if (target==="Seer") data={seerBasePolicy:await loadModuleJson(SEER_CONFIG,{readOnly:true})};
    }
    return filterMerpSpellChoices(groups,actor,skill,data,[]);
  }
  const pack=game.packs.get(PACK);
  const data=await loadSharedBaseData();
  const index=pack && game.modules?.get("rmu-spell-law")?.active
    ? await pack.getIndex({fields:INDEX_FIELDS}) : [];
  return filterMerpSpellChoices(groups,actor,skill,data,index,pack?.collection??PACK);
}
