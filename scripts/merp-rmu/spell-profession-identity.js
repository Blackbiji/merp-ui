/**
 * Temporary compatibility for RMU 1.5.x: base spell-list ownership is matched
 * against the embedded Profession Item's persisted name, NOT system.profession
 * (a derived field). Keep the Compendium display names and list data untouched.
 * Only MERP-managed known aliases are eligible; custom names are never renamed.
 * Remove this bridge when RMU exposes stable shared-list ownership.
 */
const IDENTITIES = Object.freeze({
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
