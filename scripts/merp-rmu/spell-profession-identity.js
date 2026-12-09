/**
 * Stable MERP profession Item names, independent of editorial locale.
 * RMU matches base-list ownership by Item.name; system.profession is derived.
 * Keep display translations in localization metadata, never in the identity.
 * Only known MERP-managed identities are eligible; official RMU packs are untouched.
 */
const IDENTITIES = Object.freeze({
  "fighter": ["Fighter", "Guerrier"],
  "barbarian": ["Barbarian", "Barbare"],
  "rogue": ["Rogue", "Roublard"],
  "thief": ["Thief", "Voleur"],
  "layman": ["Layman", "Sans Profession"],
  "magician": ["Magician", "Magicien"],
  "animist": ["Animist", "Animiste"],
  "alchemist": ["Alchemist", "Alchimiste"],
  "bard": ["Bard", "Barde"],
  "seer": ["Seer", "Devin"],
  "astrologer": ["Astrologer", "Astrologue"],
  "ranger": ["Rôdeur", "Ranger"],
  "lay-healer": ["Soigneur", "Lay Healer"],
  "sorcerer": ["Sorcier", "Sorcerer"],
  "drughan": ["Drughân", "Drughan"],
  "razak-zinul": ["Razak-zinul", "Razak-Zinul"],
  "honnin-priest": ["Honnin Priest", "Honnin Priest (Ônu)", "Prêtre Honnin (Ônu)"],
  "herutano": ["Herutano"],
  "kekhavra": ["Kekhavra"],
  "vracara": ["Vracara"],
  "wegech": ["Wegech"]
});

export function isCanonicalMerpSpellProfessionName(name) {
  return Object.values(IDENTITIES).some(aliases => aliases[0] === name);
}

export function canonicalSpellProfessionNameForKey(key) {
  return Object.hasOwn(IDENTITIES, key) ? IDENTITIES[key][0] : null;
}

export function canonicalEmbeddedSpellProfessionName(item) {
  if (item?.type !== "profession") return null;
  const flags = item.flags?.["merp-ui"] ?? item._source?.flags?.["merp-ui"] ?? {};
  const name = item._source?.name ?? item.name;
  const keys = [flags.compendiumSourceKey, flags.canonicalKey, flags.key];
  const known = keys.find(key => Object.hasOwn(IDENTITIES, key));
  // Compacted embedded identities retain their source key. Older imported
  // Items can instead retain only their explicit MERP compendium provenance.
  const source = item._stats?.compendiumSource ?? item._source?._stats?.compendiumSource
    ?? item.flags?.core?.sourceId ?? item.flags?.rmu?.origin?.uuid ?? "";
  if (known) {
    return IDENTITIES[known].includes(name) ? IDENTITIES[known][0] : null;
  }
  if (!String(source).startsWith("Compendium.merp-ui.merp-rmu-professions.")) return null;
  const matches = Object.values(IDENTITIES).filter(aliases => aliases.includes(name));
  return matches.length === 1 ? matches[0][0] : null;
}

export function embeddedSpellProfessionNamePatch(item) {
  const name = canonicalEmbeddedSpellProfessionName(item);
  return name && name !== (item._source?.name ?? item.name) ? {name} : null;
}

/** Apply the canonical name to a localized, independent data copy only. */
export function preserveManagedProfessionName(source, localized) {
  const canonical = canonicalEmbeddedSpellProfessionName(source);
  if (canonical) localized.name = canonical;
  return localized;
}

// Exact technical realm/profession pairs; translate presentation only.
const FRENCH_SPELL_GROUPS = Object.freeze({
  "Essence Alchemist": "Essence Alchimiste",
  "Channeling Animist": "Channeling Animiste"
});

/** Display only: callers pass a cloned selector group, never an Item. */
export function localizeSpellProfessionGroup(group,language) {
  if (language === "fr" && group) {
    const key = `${group.realms} ${group.profession}`;
    if (Object.hasOwn(FRENCH_SPELL_GROUPS,key)) group.groupName = FRENCH_SPELL_GROUPS[key];
  }
  return group;
}

/** Last-mile display fix for exact spell group captions only.
 * Do not change selection values, including options with implicit values.
 */
export function localizeSpellProfessionOptions(root,language) {
  if (language !== "fr" || !root?.querySelectorAll) return 0;
  let changed=0;
  for (const option of root.querySelectorAll("select option")) {
    const caption=String(option.label ?? option.textContent ?? "").trim().replace(/\s+/gu," ").toLowerCase();
    const key=Object.keys(FRENCH_SPELL_GROUPS).find(k=>k.toLowerCase()===caption);
    if (!key) continue;
    const value=option.value;
    if (!option.hasAttribute("value")) option.setAttribute("value",value);
    if (option.hasAttribute("label")) option.label=FRENCH_SPELL_GROUPS[key];
    else option.textContent=FRENCH_SPELL_GROUPS[key];
    changed++;
  }
  return changed;
}

// Preserve existing internal exports for compatibility.
export const localizeAlchemistSpellGroup = localizeSpellProfessionGroup;
export const localizeAlchemistSpellOptions = localizeSpellProfessionOptions;
