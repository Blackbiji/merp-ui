/** Canonical bilingual Lore entries; legacy Warg schema 2 remains readable.
 * Pure, display-only adapter. Used by the offline release migration as well.
 */
const hasText = value => typeof value === 'string' && value.trim().length > 0;
const arthedainNoteFr = "Contrôle MJ : absoluteFailure — Faux : confinement des Wargs aux hauteurs orientales et septentrionales ; sécurité supposée des terres ouvertes et du lac d'Evendim ; failure — Faux : possibilité de localiser précisément les meutes et de déterminer leur nombre à partir des échos des hurlements ; partialSuccess — Exact : principales régions du royaume, corridors de déplacement, distinction entre grandes traces et identification certaine ; success — Exact : lecture des routes, des obstacles, des saisons, des passages secondaires et des déplacements possibles ; absoluteSuccess — Exact : interprétation croisée des indices, transformations historiques du paysage et distinction entre présence attestée et présence supposée";
// Translation of the shared French note, pending author review like the five narratives.
const arthedainNoteEn = 'GM check: absolute failure — False: Wargs confined to the eastern and northern uplands; supposed safety of the open lands and Lake Evendim; failure — False: ability to pinpoint packs and determine their numbers from the echoes of their howls; partial success — Accurate: the principal regions of the kingdom, movement corridors, the distinction between large tracks and positive identification; success — Accurate: interpretation of routes, obstacles, seasons, secondary passages and possible movements; absolute success — Accurate: cross-checking evidence, historical changes to the landscape and the distinction between attested and presumed presence';

// Source signature protects the race/outcome mapping against accidental drift.
// This is an integrity check, not a cryptographic security boundary. The offline
// migration additionally verifies SHA-256 and the native result identifier.
export function loreSourceSignature(text) {
  let hash=2166136261;
  for(let i=0;i<text.length;i++) hash=Math.imul(hash^text.charCodeAt(i),16777619)>>>0;
  return `${text.length}:${hash.toString(16).padStart(8,'0')}`;
}
export function needsWargRacialTranslation(meta) {
  return meta?.creatureKey==='warg' && meta.loreKind==='racial' &&
    meta.englishTranslationStatus==='not-available';
}
function approvedRacialMetadata(meta, catalogue, resultId) {
  if(!needsWargRacialTranslation(meta)||!catalogue)return meta;
  if(catalogue.schemaVersion!==1||catalogue.creatureKey!=='warg')throw new Error('Invalid Warg Racial Lore catalogue');
  const group=catalogue.groups?.[meta.raceKey], row=group?.outcomes?.[meta.outcome];
  const fr=meta.localizations?.fr;
  if(!row||!hasText(row.text)||!hasText(group.gmNote)||group.englishEditorialStatus!=='approved'||
    (resultId && resultId!==row.resultId)||!hasText(fr?.text)||!hasText(fr?.gmNote)||
    loreSourceSignature(fr.text)!==row.sourceFrSignature||loreSourceSignature(fr.gmNote)!==group.sourceNoteSignature)
      throw new Error('Warg Racial Lore source mismatch: '+meta.raceKey+'/'+meta.outcome);
  return {...meta,schemaVersion:3,raceLabelEn:group.raceLabelEn,
    englishTranslationStatus:'available',englishEditorialStatus:'approved',
    localizations:{...meta.localizations,en:{text:row.text,gmNote:group.gmNote}}};
}
export function canonicalLoreMetadata(meta, description, catalogue=null, resultId=null) {
  // Wolf and already-converted entries must never be rewritten or inferred.
  if (meta?.creatureKey !== 'warg') return meta;
  if (meta.schemaVersion === 3) return approvedRacialMetadata(meta,catalogue,resultId);
  if (meta.schemaVersion !== 2) return meta;
  const fr = meta.localizations?.fr;
  if (!hasText(fr?.text) || !hasText(fr?.gmNote)) throw new Error('Missing Warg French source');
  const localizations = {...meta.localizations};
  const result = {...meta, schemaVersion: 3, localizations};
  // Never treat the legacy French description as an English translation.
  if (meta.englishTranslationStatus === 'not-available') return approvedRacialMetadata(result,catalogue,resultId);
  if (!['cultural','region'].includes(meta.loreKind)) throw new Error('Unexpected legacy Warg Lore family');
  const en = {...localizations.en};
  if (!hasText(en.text) && hasText(description)) en.text = description;
  if (!hasText(en.gmNote)) {
    if (meta.regionKey === 'region-arthedain') {
      if (meta.gmNote === arthedainNoteFr) en.gmNote = arthedainNoteEn;
    } else if (hasText(meta.gmNote) && meta.gmNote !== fr.gmNote) en.gmNote = meta.gmNote;
  }
  localizations.en = en;
  result.englishTranslationStatus = hasText(en.text) && hasText(en.gmNote) ? 'available' : 'partial';
  // Availability is not editorial approval: retain editorialStatus unchanged.
  return result;
}

export function resolveLoreNarrative(meta, description, lang, catalogue=null, resultId=null) {
  const canonical = canonicalLoreMetadata(meta, description, catalogue, resultId);
  const loc = canonical?.localizations ?? {};
  const requested = lang === 'fr' ? 'fr' : 'en';
  const missingText = !hasText(loc[requested]?.text);
  const missingNote = !hasText(loc[requested]?.gmNote);
  const isPending = requested === 'en' && canonical?.englishTranslationStatus === 'not-available';
  const text = isPending || missingText ? loc.fr?.text : loc[requested].text;
  const gmNote = isPending || missingNote ? loc.fr?.gmNote : loc[requested].gmNote;
  if (!hasText(text) || !hasText(gmNote)) throw new Error('Incomplete Lore narrative or GM note');
  return {text, gmNote,
    fallbackLanguage: requested === 'en' && (isPending || missingText) ? 'fr' : null,
    gmNoteFallbackLanguage: requested === 'en' && (isPending || missingNote) ? 'fr' : null};
}
