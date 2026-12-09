/**
 * MERP Hobby elections store references to the original spell-list Items.
 * RMU remains responsible for providing the eligible choices and spell data.
 * No list document is copied or modified by this adapter.
 */
export function hobbySpellReference(result) {
  const uuid = result?.spellListUuid;
  const name = result?.spellList?.name ?? result?.specialization;
  if (typeof uuid !== "string" || !uuid.trim() ||
      typeof name !== "string" || !name.trim() || name === "tbd") return null;
  if (result.spellList?._spellListUuid && result.spellList._spellListUuid !== uuid) return null;
  return {specialization:name, spellListUuid:uuid};
}

export function sameHobbySkill(a,b) {
  if (a.skillCategory !== b.skillCategory || a.skillName !== b.skillName ||
      (a.trainingGroup || "") !== (b.trainingGroup || "") ||
      (a.exotic || "") !== (b.exotic || "")) return false;
  if (a.spellListUuid && b.spellListUuid) return a.spellListUuid === b.spellListUuid;
  return (a.specialization || "") === (b.specialization || "");
}

export function attachHobbySpellReference(data,row,list) {
  if (!row?.spellListUuid || list?.type !== "spell-list" || list.uuid !== row.spellListUuid)
    throw Error("Hobby spell list reference missing or invalid");
  data.system ??= {};
  data.system.specialization = list.name;
  data.system.spellListUuid = row.spellListUuid;
  return data;
}
