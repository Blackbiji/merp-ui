import { loadModuleJson } from './json-loader.js';

const CONFIG = 'data/merp-rmu/vracara-native-spell-lists.json';
const MERP_PACK = 'Compendium.merp-ui.merp-rmu-spell-lists.Item.';
const SPLIT_KEYS = new Set(['vracara-nerve-law','vracara-organ-law']);
const LEGACY_NAME = /^(?:Nerve\s*&\s*Organ Law|Loi des Nerfs et Organes)$/iu;
const spellKey = spell => `${Number(spell.level)}\u0000${spell.name}`;

// The consolidated historical catalogue retains its legacy entries for older
// installations. This small, authoritative source supplies the Vracara
// corrections to both native materializers; no Spell Law text is shipped.
export function applyVracaraDefinitions(definitions, config) {
  if (!definitions.some(def => def.targetProfession === 'Vracara')) return definitions;
  if (config?.schemaVersion !== 1 || Object.keys(config.lists ?? {}).length !== 6) throw Error('Invalid Vracara source catalogue');
  const expected = config.sourceSpells ?? [];
  const nerve = config.lists['vracara-nerve-law']?.selectionLevels ?? [];
  const organ = config.lists['vracara-organ-law']?.selectionLevels ?? [];
  const union = new Set([...nerve,...organ]);
  const shared = nerve.filter(level => organ.includes(level));
  if (expected.length !== 25 || new Set(expected.map(spellKey)).size !== 25 || new Set(expected.map(s=>s.level)).size !== 25 || nerve.length !== 13 || organ.length !== 13 || shared.length !== 1 || shared[0] !== 1 || union.size !== 25 || expected.some(s=>!union.has(s.level))) throw Error('Invalid Vracara spell partition');
  return definitions.map(def => {
    if (def.targetProfession !== 'Vracara') return def;
    const override = config.lists[def.key];
    if (!override) throw Error(`Missing Vracara definition: ${def.key}`);
    return {...def,...override,...(SPLIT_KEYS.has(def.key) ? {expectedSourceSpells:expected} : {})};
  });
}

export async function loadVracaraDefinitions(definitions) {
  if (!definitions.some(def => def.targetProfession === 'Vracara')) return definitions;
  return applyVracaraDefinitions(definitions, await loadModuleJson(CONFIG,{readOnly:true}));
}

export function matchesVracaraSource(entry, def) {
  return entry.type === 'spell-list' && entry.name === def.name &&
    (!def.sourceProfession || entry.system?.profession === def.sourceProfession) &&
    (!def.sourceRealm || entry.system?.realms === def.sourceRealm) &&
    (!def.sourceListType || entry.system?.listType === def.sourceListType);
}

// Match name AND level against the whole licensed source. If a later RMU
// version changes the list, fail closed instead of silently losing spells.
export function selectVracaraSpells(def, spells) {
  if (!SPLIT_KEYS.has(def.key)) return spells;
  const expected = new Set((def.expectedSourceSpells ?? []).map(spellKey));
  const actual = new Set(spells.map(spellKey));
  if (spells.length !== expected.size || actual.size !== expected.size || [...expected].some(key=>!actual.has(key))) throw Error(`${def.key}: RMU source differs from the verified partition`);
  return spells.filter(spell => def.selectionLevels.includes(Number(spell.level)));
}

export function finalizeVracaraDocument(def, document, language) {
  if (def.targetProfession !== 'Vracara') return document;
  const notes = document.system?.notes;
  if (typeof notes === 'string') {
    // Canonical list notes, not an interface patch. Preserve the native rules.
    document.system.notes = notes.replace(/<h2[^>]*>.*?<\/h2>/isu,`<h2>${document.name}</h2>`);
    const scope = def.scopeNotes?.[language === 'fr' ? 'fr' : 'en'];
    if (scope) document.system.notes += `<p>${scope}</p>`;
  }
  return document;
}

export function isVracaraSplitKey(key) { return SPLIT_KEYS.has(key); }

// Protect existing learners of the old combined list. A retained UUID is
// not enough if its spell contents change. Do not silently rewrite actors.
export function legacyVracaraSplitInUse(documents, actors) {
  const old = documents.filter(doc => doc && LEGACY_NAME.test(String(doc.name ?? doc.system?.name ?? '').trim()));
  if (!old.length) return false;
  const refs = new Set(old.flatMap(doc => [doc.uuid,doc.id ? MERP_PACK+doc.id : null]).filter(Boolean));
  const consumers = typeof actors === "function" ? actors() : actors;
  return consumers.some(actor => {
    const items = [...(actor?.items ?? [])];
    const vracara = items.some(item=>item.type==='profession' && (item.name==='Vracara' || item.system?.profession==='Vracara'));
    return items.some(item=>item.type==='skill' && (refs.has(item.system?.spellListUuid) || refs.has(item.system?._spellListUuid) || (vracara && LEGACY_NAME.test(String(item.system?.specialization ?? '').trim()))));
  });
}

export function currentVracaraActors() {
  const actors = [...(game.actors ?? [])];
  for (const scene of game.scenes ?? []) for (const token of scene.tokens ?? []) if (!token.actorLink && token.actor) actors.push(token.actor);
  return actors;
}
