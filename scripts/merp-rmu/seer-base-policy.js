// Selection policy only: no spell-list Item, Actor or official pack is edited.
const MERP = 'Compendium.merp-ui.merp-rmu-spell-lists.Item.';
const NATIVE = 'Compendium.rmu-spell-law.spell-lists.Item.';
const uuidOf = entry => entry?._spellListUuid ?? entry?.uuid;

export function preferSeerBaseLists(groups, actor, policy) {
  const pairs = policy?.pairs;
  if (policy?.schemaVersion !== 1 || !Array.isArray(pairs) || pairs.length !== 6 ||
      new Set(pairs.map(p=>p.key)).size !== 6 || new Set(pairs.map(p=>p.merpId)).size !== 6 ||
      new Set(pairs.map(p=>p.nativeId)).size !== 6 ||
      pairs.some(p=>!p.key?.startsWith('seer-') || !/^[A-Za-z0-9]{16}$/.test(p.merpId) || !/^[A-Za-z0-9]{16}$/.test(p.nativeId))) {
    throw Error('Invalid Seer base-list policy');
  }
  const eligible = new Set(groups.flatMap(g=>(g.spellLists??[]).map(uuidOf)));
  const held = new Set([...(actor?.items??[])].filter(i=>i.type==='skill')
    .flatMap(i=>[i.system?.spellListUuid,i.system?._spellListUuid]).filter(Boolean));
  const hidden = new Set();
  for (const pair of pairs) {
    const merp=MERP+pair.merpId, native=NATIVE+pair.nativeId;
    if (held.has(native)) {
      // A legacy learner keeps the native choice and its existing reference.
      // If both forms have already been learned, keep both editable.
      if (!held.has(merp)) hidden.add(merp);
    } else if (eligible.has(merp) || held.has(merp)) {
      hidden.add(native);
    }
    // Otherwise leave a native fallback that RMU already considers eligible.
  }
  if (![...hidden].some(uuid=>eligible.has(uuid))) return groups;
  return groups.map(g=>({...g,spellLists:(g.spellLists??[]).filter(e=>!hidden.has(uuidOf(e)))}))
    .filter(g=>g.spellLists.length);
}
