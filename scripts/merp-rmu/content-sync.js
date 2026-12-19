import { addForcedFieldDeletion } from "./document-update-operators.js";
import { sameJsonValue, isAbsentDerivedItemAlias } from "./compendium-diff.js";
import { loadModuleJson, invalidateModuleJson, moduleJsonCacheStats } from "./json-loader.js";
/**
 * MERP-UI: safe source-driven refresh of *existing* Compendium documents.
 * Works after Foundry migrates shipped NeDB seeds to persistent LevelDB:
 * those libraries will not otherwise change when a developer edits source JSON.
 *
 * - GM + RMU only; digest checked once per release (world setting).
 * - Documents matched ONLY by MERP-UI source key, never by translated name.
 * - No document/page deletion or recreation; original IDs and links survive.
 * - Journal source pages are updated in place, extra pages are preserved.
 * - World Items, character Items and GM-created Journals are never auto-edited.
 * - Import copies of Journals can be updated EXPLICITLY using worldJournals.
 * - Errors prevent the world fingerprint being committed (retry next login).
 */
import { contentLanguage, localizeManagedDocument } from './localization.js';
import { localizeJournalDocument } from './content-localization.js';
import { organizeUpdatedCompendium, queueCompendiumMaintenance } from './compendium-content.js';
import { equivalentJournalHtml } from './html-equivalence.js';
import { decodeCompendiumSource, compactSourceCatalogPath, isConsolidatedSourcePath } from './compendium-source-catalog.js';

const MODULE_ID = 'merp-ui';
const FINGERPRINT_SETTING = 'merpRmuContentSourceFingerprint';
const OPTIONS = { render: false, merpUiCompendiumPackMaintenance: true, merpUiSourceSynchronization: true };
// Serialize updates instead of sharing an in-flight Promise across languages.
// In particular a FR request must never silently inherit a running EN sync.
let synchronizationQueue = Promise.resolve();
const SYNC_STATE_SCHEMA = 'v7'; // Apply individual MERP spell translations once on upgrade.

export function registerMerpRmuContentSyncSettings() {
  if (!game.settings.settings.has(`${MODULE_ID}.${FINGERPRINT_SETTING}`)) {
    game.settings.register(MODULE_ID, FINGERPRINT_SETTING, {
      name: 'MERP-RMU — empreinte des contenus synchronisés',
      scope: 'world', config: false, type: String, default: ''
    });
  }
}

// The manifest remains fresh; immutable catalogue data are shared across all
// MERP-ui runtime consumers. Reconstruction clones each returned document.
const SOURCE_MANIFEST = 'source/compendiums/content-sync-manifest.json';
const LANGUAGE_DATA = 'data/merp-rmu/languages-v1.json';
const LANGUAGE_PACK = 'merp-rmu-languages';
const HERB_DATA = 'data/merp-rmu/herbs-v1.json';
const HERB_PACK = 'merp-rmu-herbs';
let lastSourceManifestFingerprint = null;

export async function loadCompendiumSourceManifest() {
  const manifest = await loadModuleJson(SOURCE_MANIFEST, { uncached: true });
  const fingerprint = manifest?.fingerprint ?? null;
  if (lastSourceManifestFingerprint !== null && fingerprint !== lastSourceManifestFingerprint) {
    invalidateModuleJson();
  }
  lastSourceManifestFingerprint = fingerprint;
  return manifest;
}

async function loadJson(relativePath) {
  if (relativePath === SOURCE_MANIFEST) return loadCompendiumSourceManifest();
  if (!isConsolidatedSourcePath(relativePath)) throw Error(`Invalid MERP-RMU source path: ${relativePath}`);
  const data = await loadModuleJson(relativePath, { readOnly: true });
  if (relativePath === LANGUAGE_DATA && (!Array.isArray(data?.journals) || !Array.isArray(data?.folders))) {
    invalidateModuleJson(relativePath);
    throw Error('Missing consolidated language journals or folders');
  }
  if (relativePath === HERB_DATA && (!Array.isArray(data?.items) || !Array.isArray(data?.folders))) {
    invalidateModuleJson(relativePath);
    throw Error('Missing consolidated herb items or folders');
  }
  return data;
}

/** Reconstruct the exact published language source envelope from data already
 * shipped with MERP-ui. Unlike reading the pack as its own authority, this
 * also repairs stale or missing entries in older worlds. Geographic folders
 * are maintained in the dedicated language catalogue. The release build must verify this mapping against all
 * canonical language source JSONs before omitting them from distribution. */
export function languageSourceFromData(data, row) {
  const matches = (data?.journals ?? []).filter(entry => entry.key === row.key);
  if (matches.length !== 1 || !row.key.startsWith('langage-')) {
    throw Error(`Invalid consolidated language source: ${row.key}`);
  }
  const entry = matches[0];
  if (!entry.folder || !Array.isArray(entry.document?.pages)) {
    throw Error(`Unexpected language journal structure: ${row.key}`);
  }
  const localizations = foundry.utils.deepClone(entry.localizations);
  for (const locale of ['fr', 'en']) {
    const translation = localizations?.[locale];
    if (!translation?.name || !Array.isArray(translation.pages) ||
        translation.pages.length !== entry.document.pages.length) {
      throw Error(`Incomplete ${locale} language journal: ${row.key}`);
    }
    for (const page of translation.pages) {
      if (!page.name || typeof page.text?.content !== 'string') {
        throw Error(`Incomplete ${locale} language journal page: ${row.key}`);
      }
      page.title ??= {};
      page.title.show = false;
    }
  }
  const folders = (data?.folders ?? []).filter(folder => folder.key === entry.folder);
  if (folders.length !== 1 || folders[0].parent != null) {
    throw Error(`Invalid geographic language folder: ${row.key}`);
  }
  const paths = {fr: [], en: []};
  for (const locale of ['fr', 'en']) {
    const name = folders[0].localizations?.[locale]?.name;
    if (!name) throw Error(`Incomplete ${locale} language folder: ${row.key}`);
    paths[locale].push(name);
  }
  return {
    key: entry.key,
    sourceFile: LANGUAGE_DATA,
    folderKey: entry.folder,
    document: foundry.utils.deepClone(entry.document),
    localizations,
    compendiumFolderPath: paths,
    compendiumFolderKeyPath: [entry.folder]
  };
}

/** Rebuild the canonical Herb source envelope, including the bilingual
 * folder ancestry (e.g. Poisons > Muscle). The release build must check
 * exact equality with every individual source before excluding those files. */
export function herbSourceFromData(data, row) {
  const matches = (data?.items ?? []).filter(entry => entry.key === row.key);
  if (matches.length !== 1 || !row.key.startsWith('herb-')) {
    throw Error(`Invalid consolidated herb source: ${row.key}`);
  }
  const entry = matches[0];
  const provenance = entry.document?.flags?.[MODULE_ID];
  if (entry.document?.type !== 'herb' || provenance?.key !== row.key || provenance?.collection !== HERB_PACK) {
    throw Error(`Unexpected herb document structure: ${row.key}`);
  }
  for (const locale of ['fr', 'en']) {
    const translation = entry.localizations?.[locale];
    if (!translation?.name || typeof translation.system?.notes !== 'string') {
      throw Error(`Incomplete ${locale} herb localization: ${row.key}`);
    }
  }
  const keys = [];
  const paths = { fr: [], en: [] };
  const seen = new Set();
  if (!entry.folder) throw Error(`Missing herb folder: ${row.key}`);
  for (let key = entry.folder; key; ) {
    if (seen.has(key)) throw Error(`Circular herb folder: ${key}`);
    seen.add(key);
    const folders = (data?.folders ?? []).filter(folder => folder.key === key);
    if (folders.length !== 1) throw Error(`Invalid herb folder: ${key}`);
    const folder = folders[0];
    keys.unshift(key);
    for (const locale of ['fr', 'en']) {
      const name = folder.localizations?.[locale]?.name;
      if (!name) throw Error(`Incomplete ${locale} herb folder: ${key}`);
      paths[locale].unshift(name);
    }
    key = folder.parent;
  }
  return {
    key: entry.key,
    sourceFile: HERB_DATA,
    folderKey: entry.folder,
    document: foundry.utils.deepClone(entry.document),
    localizations: foundry.utils.deepClone(entry.localizations),
    compendiumFolderPath: paths,
    compendiumFolderKeyPath: keys
  };
}

export async function loadCompendiumSource(packDefinition, row) {
  if (!row?.key || row.file !== `source/compendiums/${packDefinition.name}/${row.key}.json`) {
    throw Error(`Unexpected compendium source mapping: ${row?.key}`);
  }
  if (packDefinition.name === LANGUAGE_PACK) {
    if (packDefinition.type !== 'JournalEntry' ||
        row.file !== `source/compendiums/${LANGUAGE_PACK}/${row.key}.json`) {
      throw Error(`Unexpected language source mapping: ${row.key}`);
    }
    return languageSourceFromData(await loadJson(LANGUAGE_DATA), row);
  }
  if (packDefinition.name === HERB_PACK) {
    if (packDefinition.type !== 'Item' ||
        row.file !== `source/compendiums/${HERB_PACK}/${row.key}.json`) {
      throw Error(`Unexpected herb source mapping: ${row.key}`);
    }
    return herbSourceFromData(await loadJson(HERB_DATA), row);
  }
  const path = compactSourceCatalogPath(packDefinition.name);
  const catalog = await loadJson(path);
  const source = await decodeCompendiumSource(catalog, packDefinition.name, row.key, loadJson);
  if ((packDefinition.type === 'JournalEntry') !== Array.isArray(source.document?.pages)) {
    throw Error(`Unexpected source document type: ${row.key}`);
  }
  return source;
}

/** Shared access for the Introduction and imported journal-folder localizer. */
export async function loadCompendiumSourceByKey(packName, key) {
  const manifest = await loadJson(SOURCE_MANIFEST);
  const pack = manifest.packs?.find(p => p.name === packName);
  const row = pack?.sources?.find(r => r.key === key);
  if (!row) throw Error(`Missing compendium source: ${packName}/${key}`);
  return loadCompendiumSource(pack, row);
}

function equal(left, right) {
  return sameJsonValue(left, right);
}

function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

/** Create narrow patches, preserving data outside the MERP-RMU source schema. */
function addChangedLeaves(patch, prefix, current, wanted, itemType) {
  // RMU Item descriptions and managed Herb notes are HTML, just like Journal page contents.
  // Foundry normalizes harmless serialization details (<br /> -> <br>,
  // & -> &amp;). Compare rendered HTML, otherwise Magician is rewritten
  // on every EN synchronization even when the description is unchanged.
  // Keep strict comparisons for all other Item fields, especially rules data.
  if ((prefix === 'system.description' || (prefix === 'system.notes' && itemType === 'herb')) &&
      equivalentJournalHtml(current, wanted)) return;
  if (isObject(wanted)) {
    for (const [key, value] of Object.entries(wanted)) {
      addChangedLeaves(patch, `${prefix}.${key}`, current?.[key], value, itemType);
    }
  } else if (!equal(current, wanted)) {
    patch[prefix] = wanted;
  }
}

function plannedItemUpdate(document, source, language) {
  const localized = localizeManagedDocument(source.document, source.localizations, language);
  const current = document.toObject();
  const patch = {};
  if (current.name !== localized.name) patch.name = localized.name;
  if (localized.img != null && current.img !== localized.img) patch.img = localized.img;
  if (localized.system) {
    // Only skip known derived aliases absent from the persisted Item.
    // Do not suppress real fields on earlier supported RMU versions.
    const supportedSystem = { ...localized.system };
    for (const key of Object.keys(supportedSystem)) {
      if (isAbsentDerivedItemAlias(current, `system.${key}`)) delete supportedSystem[key];
    }
    addChangedLeaves(patch, 'system', current.system ?? {}, supportedSystem, localized.type);
  }
  // v2.0.5: synchronize only the approved race-match metadata. Previously
  // plannedItemUpdate copied system and names but never flags; existing
  // Compendium Race Items would miss dual-ancestry tags after an update.
  // Never replace the entire flags namespace or touch unrelated documents.
  if (localized.type === 'race' && Array.isArray(localized.flags?.[MODULE_ID]?.raceMatchTags)) {
    const desired = localized.flags[MODULE_ID].raceMatchTags;
    if (!equal(current.flags?.[MODULE_ID]?.raceMatchTags ?? [], desired)) {
      patch[`flags.${MODULE_ID}.raceMatchTags`] = desired;
    }
  }
  // Update only the editorial provenance of managed Herutano lists.
  if (localized.type === 'spell-list' && source.key.startsWith('herutano-')) {
    const desired = localized.flags?.[MODULE_ID] ?? {};
    for (const key of ['profession','merpRealm','contentVersion','source']) {
      if (desired[key] !== undefined && !equal(current.flags?.[MODULE_ID]?.[key], desired[key])) {
        patch[`flags.${MODULE_ID}.${key}`] = desired[key];
      }
    }
  }
  // Synchronize resolver metadata for migrated native professions.
  if (['bard','herutano'].includes(source.key) && source.resolverBacked) {
    const flags = source.document.flags?.[MODULE_ID] ?? {};
    if (source.key === 'herutano') for (const key of ['compendiumNativeProfession','contentVersion','source']) {
      if (flags[key] !== undefined && !equal(current.flags?.[MODULE_ID]?.[key], flags[key])) patch[`flags.${MODULE_ID}.${key}`] = flags[key];
    }
    const desired = flags.nativeProfessionDefinition;
    if (desired && !equal(current.flags?.[MODULE_ID]?.nativeProfessionDefinition, desired)) {
      patch[`flags.${MODULE_ID}.nativeProfessionDefinition`] = desired;
    }
  }
  // The source may modify effects, but never remove user-added effects automatically.
  const original = localized.effects ?? [];
  if (original.length && !equal(original, current.effects?.slice?.(0, original.length))) {
    // Review these manually rather than replacing embedded Effect IDs.
    console.warn(`${MODULE_ID} | Effects require manual review: ${document.name}`);
  }
  return patch;
}

function plannedJournalUpdate(journal, source, language) {
  const localized = localizeJournalDocument(source.document, source.localizations, language);
  const currentPages = journal.pages?.contents ?? [];
  const sourcePages = localized.pages ?? [];
  const patch = {};
  const pages = [];
  if (journal.name !== localized.name) patch.name = localized.name;
  if (currentPages.length < sourcePages.length) {
    // Never invent new page IDs or shuffle existing pages. The GM can inspect it.
    throw Error(`${journal.name}: ${currentPages.length} pages in pack; ${sourcePages.length} required`);
  }
  // The original source order is stable. An imported extra page is kept as-is.
  for (let i = 0; i < sourcePages.length; i++) {
    const current = currentPages[i];
    const target = sourcePages[i];
    // A dedicated settings-guide localizer owns this seventh page. Never
    // overwrite or flip its locale as a side effect of source synchronization.
    if (current.flags?.[MODULE_ID]?.settingsGuidePage ||
        target.flags?.[MODULE_ID]?.settingsGuidePage) continue;
    const update = { _id: current.id };
    if (current.name !== target.name) update.name = target.name;
    if (target.text?.content !== undefined && !equivalentJournalHtml(current.text?.content, target.text.content)) {
      update['text.content'] = target.text.content;
    }
    if (target.title?.show === false && current.title?.show !== false) {
      update['title.show'] = false;
    }
    if (Object.keys(update).length > 1) pages.push(update);
  }
  return { patch, pages };
}

// Shared source metadata for both new compendium entries and existing ones.
// The caller chooses the build language: an existing seed keeps its original
// language, while a newly created entry records the current build language.
function sourceMetadataValues(source, packName, buildLanguage) {
  return {
    compendiumSourceKey: source.key,
    compendiumPack: packName,
    compendiumSourceFile: source.sourceFile ?? null,
    compendiumFolderKey: source.folderKey ?? null,
    compendiumBuildLanguage: buildLanguage,
    compendiumLocalizations: source.localizations ?? {},
    compendiumAgeVariants: source.ageVariants ?? null,
    compendiumFolderPath: source.compendiumFolderPath ?? { fr: [], en: [] },
    compendiumFolderKeyPath: source.compendiumFolderKeyPath ?? [],
    compendiumResolverBacked: Boolean(source.resolverBacked)
  };
}

function metadataPatch(doc, source, sourceRecord, packName, language) {
  const flags = doc.flags?.[MODULE_ID] ?? {};
  // Existing localization has its own lifecycle; preserve the built seed locale.
  const values = sourceMetadataValues(source, packName, flags.compendiumBuildLanguage ?? language);
  const patch = {};
  for (const [key, value] of Object.entries(values)) {
    if (!equal(flags[key], value)) patch[`flags.${MODULE_ID}.${key}`] = value;
  }

  // Foundry merges nested flag objects instead of removing absent keys.
  // Early RC5 culture seeds stored cultureRanks inside localization metadata.
  // That field is not present in the canonical localizations: remove it
  // explicitly, otherwise checkContent() reports the two Eriadorians forever.
  for (const locale of ['fr', 'en']) {
    const currentSystem = flags.compendiumLocalizations?.[locale]?.system;
    const sourceSystem = source.localizations?.[locale]?.system;
    if (Object.prototype.hasOwnProperty.call(currentSystem ?? {}, 'cultureRanks') &&
        !Object.prototype.hasOwnProperty.call(sourceSystem ?? {}, 'cultureRanks')) {
      addForcedFieldDeletion(patch, `flags.${MODULE_ID}.compendiumLocalizations.${locale}.system.cultureRanks`);
    }
  }
  return patch;
}

/** Exported, pure planning functions for CI tests and future migrations. */
export function planSourceDocumentUpdate(doc, source, sourceRecord, packName, language) {
  if (!doc || !source?.document || source.key !== sourceRecord.key) throw Error('Invalid MERP-RMU source mapping');
  const journal = Array.isArray(source.document.pages);
  const plan = journal ? plannedJournalUpdate(doc, source, language)
    : { patch: plannedItemUpdate(doc, source, language), pages: [] };
  const metadata = metadataPatch(doc, source, sourceRecord, packName, language);
  const patch = { ...plan.patch, ...metadata };
  if (Object.keys(patch).length || plan.pages.length) {
    patch[`flags.${MODULE_ID}.compendiumSourceHash`] = sourceRecord.hash;
  }
  return { patch, pages: plan.pages };
}

/** An additional source shipped by a new release may be absent from an older
 * migrated LevelDB pack. Create it with the same stable ID as a fresh install. */
function createDataForSource(source, record, packName, language, type) {
  const data = type === 'JournalEntry'
    ? localizeJournalDocument(source.document, source.localizations, language)
    : localizeManagedDocument(source.document, source.localizations, language);
  data._id = record.id;
  delete data.folder; // New documents start at root; existing folder maintenance can move them.
  data.flags ??= {};
  data.flags[MODULE_ID] ??= {};
  Object.assign(data.flags[MODULE_ID], {
    ...sourceMetadataValues(source, packName, language),
    compendiumSourceHash: record.hash
  });
  if (type === 'JournalEntry') {
    for (const page of data.pages ?? []) {
      page.title ??= {};
      page.title.show = false;
    }
  }
  return data;
}

function hasChanges(plan) { return Boolean(Object.keys(plan.patch).length || plan.pages.length); }

/**
 * Apply a plan with an explicit database context. In particular, a
 * Compendium JournalEntry is a top-level pack document, whereas its
 * JournalEntryPages are embedded in that document. Calling update() on a
 * cached JournalEntry with an inherited/stale parent context can make
 * Foundry try to update a JournalEntry *inside* a JournalEntry.
 */
async function applyPlan(document, plan, { dryRun = false, pack = null } = {}) {
  if (dryRun || !hasChanges(plan)) return;

  if (Object.keys(plan.patch).length) {
    try {
      if (pack) {
        const cls = pack.documentName === 'JournalEntry' ? JournalEntry : Item;
        await cls.updateDocuments(
          [{ _id: document.id, ...plan.patch }],
          { ...OPTIONS, pack: pack.collection }
        );
      } else {
        await document.update(plan.patch, OPTIONS);
      }
    } catch (error) {
      throw Error(`metadata/top-level update: ${error.message}`, { cause: error });
    }
  }

  if (plan.pages.length) {
    try {
      const parent = pack ? await pack.getDocument(document.id) : document;
      if (!parent) throw Error(`JournalEntry ${document.id} unavailable after update`);
      // An embedded page must be updated with the Journal as its parent.
      await JournalEntryPage.updateDocuments(
        plan.pages, { ...OPTIONS, parent }
      );
    } catch (error) {
      throw Error(`JournalEntryPage update: ${error.message}`, { cause: error });
    }
  }
}

async function synchronizePack(packDefinition, { language, dryRun, worldJournals }) {
  const result = { pack: packDefinition.name, scanned: 0, changed: 0, created: 0, pageUpdates: 0, worldJournals: 0, skipped: 0, errors: [] };
  const pack = game.packs.get(`${MODULE_ID}.${packDefinition.name}`);
  if (!pack) { result.errors.push('Compendium missing'); return result; }
  const index = await pack.getIndex({ fields: ['flags.merp-ui.compendiumSourceKey', 'flags.merp-ui.key'] });
  const byKey = new Map();
  const ids = new Set([...index].map((entry) => entry._id));
  for (const row of index) {
    const flags = row.flags?.[MODULE_ID] ?? {};
    const key = flags.compendiumSourceKey ?? flags.key;
    if (key) byKey.set(key, row._id);
  }
  const proposed = [];
  for (const row of packDefinition.sources) {
    try {
      const id = byKey.get(row.key);
      if (!id && ids.has(row.id)) {
        result.errors.push(`${row.key}: document ID exists but provenance key is different`);
        continue;
      }
      const source = await loadCompendiumSource(packDefinition, row);
      if (!id) {
        proposed.push({ create: createDataForSource(source, row, packDefinition.name, language, packDefinition.type) });
        continue;
      }
      const document = await pack.getDocument(id);
      if (!document) { result.errors.push(`${row.key}: unable to read document`); continue; }
      const plan = planSourceDocumentUpdate(document, source, row, packDefinition.name, language);
      result.scanned++;
      if (hasChanges(plan)) proposed.push({ document, plan });
      if (worldJournals && packDefinition.type === 'JournalEntry') {
        for (const journal of game.journal?.contents ?? []) {
          const flags = journal.flags?.[MODULE_ID] ?? {};
          if (flags.compendiumPack !== packDefinition.name || flags.compendiumSourceKey !== row.key) continue;
          const worldPlan = planSourceDocumentUpdate(journal, source, row, packDefinition.name, language);
          if (hasChanges(worldPlan)) {
            // An explicitly requested world refresh can replace editorial text,
            // but never adds/deletes documents or touches character Items.
            proposed.push({ document: journal, plan: worldPlan, world: true });
          }
        }
      }
    } catch (error) {
      result.errors.push(`${row.key}: ${error.message}`);
    }
  }
  if (!proposed.length) return result;
  const wasLocked = Boolean(pack.locked ?? pack.metadata?.locked);
  try {
    if (!dryRun && wasLocked) {
      if (typeof pack.configure !== 'function') throw Error('Compendium cannot be unlocked');
      await pack.configure({ locked: false });
    }
    for (const { document, plan, world, create } of proposed) {
      try {
        if (create) {
          if (!dryRun) {
            const cls = packDefinition.type === 'JournalEntry' ? JournalEntry : Item;
            await cls.create(create, {
              pack: pack.collection ?? `${MODULE_ID}.${packDefinition.name}`,
              keepId: true, keepEmbeddedIds: true,
              render: false, renderSheet: false,
              merpUiSourceSynchronization: true
            });
          }
          result.created++;
          continue;
        }
        await applyPlan(document, plan, { dryRun, pack: world ? null : pack });
        if (world) result.worldJournals++;
        else result.changed++;
        result.pageUpdates += plan.pages.length;
      } catch (error) {
        console.error(`${MODULE_ID} | Source synchronization failed`, {
          pack: packDefinition.name, document: create?.name ?? document?.name,
          id: document?.id ?? create?._id, error
        });
        result.errors.push(`${create?.name ?? document?.name}: ${error.message}`);
      }
    }
  } finally {
    if (!dryRun && wasLocked) await pack.configure({ locked: true });
  }
  // New source records enter the Compendium at its root, then receive the
  // same localized folder placement as existing records.
  // Race folder assignments can change without adding any documents (for
  // example moving the five common races into "Races Communes"). Reorganize
  // the Race pack after such source metadata updates too, in the same boot.
  if ((result.created || (['merp-rmu-races', LANGUAGE_PACK].includes(packDefinition.name) && result.changed)) && !dryRun) {
    try {
      await organizeUpdatedCompendium(packDefinition.name, language);
    } catch (error) {
      result.errors.push(`Folder organization: ${error.message}`);
    }
  }
  return result;
}

/**
 * CLEAN-26: retire the single MERP-UI copy of Starlights now provided by
 * native RMU Spell Law. The published LevelDB pack and worlds migrated before
 * CLEAN-26 can retain this one document even after its JSON source is removed.
 * Delete only the document with our stable ID AND original MERP-UI source key;
 * never delete a World Item, character list, or an unrelated GM-created item.
 */
async function retireObsoleteAstrologerStarlights({ dryRun = false } = {}) {
  const pack = game.packs.get(`${MODULE_ID}.merp-rmu-spell-lists`);
  if (!pack) throw Error('MERP-RMU spell-list compendium missing');
  const id = '3ektZqykfci9Eh17';
  const doc = await pack.getDocument(id);
  if (!doc) return { retired: 0 };
  const flags = doc.flags?.[MODULE_ID] ?? {};
  if ((flags.compendiumSourceKey ?? flags.key) !== 'astrologer-starlights') {
    throw Error('CLEAN-26: Starlights ID has unexpected provenance; no deletion performed');
  }
  if (dryRun) return { retired: 0, pendingRetirement: 1 };
  const locked = Boolean(pack.locked ?? pack.metadata?.locked);
  try {
    if (locked) {
      if (typeof pack.configure !== 'function') throw Error('Spell-list compendium cannot be unlocked');
      await pack.configure({ locked: false });
    }
    await Item.deleteDocuments([id], {
      ...OPTIONS, pack: pack.collection,
      merpUiObsoleteSourceRetirement: true
    });
  } finally {
    if (locked) await pack.configure({ locked: true });
  }
  console.info(`${MODULE_ID} | Retired MERP-UI duplicate Starlights; native RMU list preserved.`);
  return { retired: 1 };
}

/** RC5: verify ALL cultural source records at every GM startup.
 * The distributed LevelDB compendium may contain stale records even when the
 * world fingerprint and per-document source hashes match. Compare actual
 * source content rather than relying on fingerprints alone. Only the culture
 * pack is checked; other packs are untouched on an unchanged release.
 */
async function repairCultureCompendium(manifest, language, { dryRun = false } = {}) {
  const definition = manifest.packs.find(p => p.name === 'merp-rmu-cultures');
  if (!definition) return { pack: 'merp-rmu-cultures', errors: ['Culture source pack missing'] };
  const result = await synchronizePack(definition, { language, dryRun, worldJournals: false });
  if (!dryRun && !result.errors.length && (result.changed || result.created)) {
    // Verify with a fresh read/plan, detecting writes that did not persist.
    const verify = await synchronizePack(definition, { language, dryRun: true, worldJournals: false });
    if (verify.changed || verify.created || verify.errors.length) {
      result.errors.push(`Post-write audit: ${verify.changed} discrepancies, ${verify.created} missing, ${verify.errors.length} errors`);
    }
  }
  return result;
}

async function performSync({ force = false, dryRun = false, worldJournals = false, notify = false, packs = null, language = null } = {}) {
  if (!game.user?.isGM || game.system?.id !== 'rmu') return { skipped: true, reason: 'not-gm-or-rmu' };
  const manifest = await loadJson('source/compendiums/content-sync-manifest.json');
  // Run before the fingerprint fast path: older migrated packs can retain this source.
  const obsoleteSpellList = await retireObsoleteAstrologerStarlights({ dryRun });
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.packs)) throw Error('Invalid MERP-RMU sync manifest');
  // Compendiums contain one active editorial language at a time.  A source
  // fingerprint alone would incorrectly skip FR/EN switches, leaving 454+
  // documents in the previous language.  Track the *installed* locale too.
  const effectiveLanguage = language === 'en' ? 'en' : language === 'fr' ? 'fr' : contentLanguage();
  // A schema prefix invalidates previous versions' potentially stale stamps
  // once, without making every later startup rescan all 455 documents.
  const installedRevision = `${SYNC_STATE_SCHEMA}:${manifest.fingerprint}:${effectiveLanguage}`;
  const previous = game.settings.get(MODULE_ID, FINGERPRINT_SETTING);
  if (!force && !dryRun && !worldJournals && !packs && previous === installedRevision) {
    const guard = await repairCultureCompendium(manifest, effectiveLanguage);
    if (guard.errors?.length) console.warn(`${MODULE_ID} | Culture startup guard`, guard);
    return { skipped: true, reason: 'already-current', fingerprint: manifest.fingerprint,
      language: effectiveLanguage, cultureGuard: guard, obsoleteSpellList };
  }
  const selected = packs ? new Set(packs) : null;
  const results = [];
  for (const pack of manifest.packs) {
    if (selected && !selected.has(pack.name)) continue;
    try {
      results.push(await synchronizePack(pack, { language: effectiveLanguage, dryRun, worldJournals }));
    } catch (error) {
      results.push({ pack: pack.name, errors: [error.message] });
    }
  }
  // Verify the entire culture pack after a full startup synchronization.
  // Skip this extra pass for explicit pack operations, previews, or imported journals.
  if (!dryRun && !worldJournals && !selected) {
    try {
      results.push(await repairCultureCompendium(manifest, effectiveLanguage));
    } catch (error) {
      results.push({ pack: 'merp-rmu-cultures:culture-guard', errors: [error.message] });
    }
  }
  const totalErrors = results.reduce((n, r) => n + (r.errors?.length ?? 0), 0);
  const changed = results.reduce((n, r) => n + (r.changed ?? 0), 0);
  const created = results.reduce((n, r) => n + (r.created ?? 0), 0);
  const outcome = { auditRevision: SYNC_STATE_SCHEMA, fingerprint: manifest.fingerprint, language: effectiveLanguage, dryRun, changed, created, errors: totalErrors, obsoleteSpellList, packs: results };
  if (!dryRun && !worldJournals && !selected && !totalErrors && previous !== installedRevision) {
    await game.settings.set(MODULE_ID, FINGERPRINT_SETTING, installedRevision);
  }
  if (notify && ui?.notifications) {
    const msg = `MERP-UI : ${changed} actualisée(s), ${created} ajoutée(s), ${totalErrors} erreur(s).`;
    // Foundry notifications methods rely on their instance (`this`). Do not
    // extract them with a conditional expression: doing so loses the binding.
    // UI feedback must never invalidate a completed content synchronization.
    try {
      if (totalErrors) ui.notifications.warn(msg);
      else ui.notifications.info(msg);
    } catch (error) {
      console.warn(`${MODULE_ID} | Content sync notification failed`, error);
    }
  }
  if (totalErrors) console.warn(`${MODULE_ID} | Sync result with errors`, outcome);
  else console.log(`${MODULE_ID} | Content sync`, outcome);
  return outcome;
}

export function synchronizeMerpRmuSources(options = {}) {
  // Capture the language now, before requests are queued. Manual diagnostics
  // follow the persisted World setting, not another task's temporary override.
  const configuredLanguage = game.settings.get(MODULE_ID, 'contentLanguage');
  const requestedLanguage = options.language === 'en' ? 'en'
    : options.language === 'fr' ? 'fr'
    : configuredLanguage === 'en' || configuredLanguage === 'fr'
      ? configuredLanguage : contentLanguage();
  const request = { ...options, language: requestedLanguage };
  // Share the same exclusive maintenance queue as the FR/EN library pass.
  // Keep the local queue to preserve source-request ordering and language.
  const operation = synchronizationQueue.then(() =>
    queueCompendiumMaintenance(async () => {
      const started = performance.now();
      const before = moduleJsonCacheStats();
      try {
        return await performSync(request);
      } finally {
        // Diagnostic only: compare the duration and cache misses over successive
        // FR/EN switches in F12. No changes to the synchronization outcome.
        console.info(`${MODULE_ID} | shared module JSON cache`, {
          language: requestedLanguage,
          durationMs: Math.round(performance.now() - started),
          reused: moduleJsonCacheStats().hits - before.hits,
          loaded: moduleJsonCacheStats().misses - before.misses,
          cachedFiles: moduleJsonCacheStats().cachedFiles
        });
      }
    })
  );
  // A failed request must not block later retries or locale changes.
  synchronizationQueue = operation.catch(() => undefined);
  return operation;
}

