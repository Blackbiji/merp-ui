import { sameJsonValue } from "./compendium-diff.js";
import { contentLanguage } from "./localization.js";
import { getRmuCompendiumIndex } from "./rmu-adapter.js";

const MODULE_ID = "merp-ui";

// Signalling is reserved for explicitly attested systems. Iglishmêk is
// separate from Khuzdul; Waildyth uses RMU's signalling proficiency for
// acoustic signals. Labba and Debased Labba are exclusively oral in MERP-RMU.
const ORAL_ONLY_LANGUAGES = new Set(["labba", "debased-labba"]);
const SIGNAL_ONLY_LANGUAGES = new Map([
  ["waildyth", "Waildyth"],
  ["iglishmek", "Iglishmêk"]
]);


// RMU Core uses the native Skill names "Spoken" and "Written" (Lore).
// Legacy MERP-UI Actors may still carry the older names; recognize them
// when comparing embedded Skills, but always create from RMU Core sources.
const RMU_LANGUAGE_SKILL_NAMES = Object.freeze({
  Spoken: ["Spoken", "Language Spoken"],
  Written: ["Written", "Language Written"]
});

function canonicalRmuLanguageSkillName(itemOrName) {
  const names = typeof itemOrName === "string"
    ? [itemOrName]
    : [itemOrName?.name, itemOrName?.system?.name];

  for (const [canonical, aliases] of Object.entries(RMU_LANGUAGE_SKILL_NAMES)) {
    if (names.some((name) => aliases.includes(String(name ?? "").trim()))) {
      return canonical;
    }
  }
  return null;
}

export function normalizeCampaignLanguageKey(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase()
    .replace(/[’'`´]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function localizedCampaignLanguageName(
  language,
  data,
  { languageCode = contentLanguage() } = {}
) {
  const technicalName = String(language?.name ?? "").trim();
  if (!technicalName) return technicalName;
  const registry = data?.metadata?.languageDisplayNames?.[languageCode] ?? {};
  return registry[technicalName] ?? technicalName;
}

export function campaignLanguageIdentityResolver(data) {
  const aliases = new Map();
  const displayNames = data?.metadata?.languageDisplayNames ?? {};

  const register = (visibleName, technicalName) => {
    const aliasKey = normalizeCampaignLanguageKey(visibleName);
    const technicalKey = normalizeCampaignLanguageKey(technicalName);
    if (!aliasKey || !technicalKey) return;
    aliases.set(aliasKey, technicalKey);
  };

  for (const registry of Object.values(displayNames)) {
    for (const [technicalName, visibleName] of Object.entries(registry ?? {})) {
      register(technicalName, technicalName);
      register(visibleName, technicalName);
    }
  }

  // Starting Languages are the authoritative technical vocabulary even if a
  // language has no translated display-name override.
  for (const entry of data?.items ?? []) {
    if (entry?.document?.type !== "culture") continue;
    const starting =
      entry?.document?.flags?.["merp-ui"]?.languages?.starting ?? [];
    for (const language of starting) {
      if (!language?.name) continue;
      register(language.name, language.name);
    }
  }

  return (language) => {
    const flagged = String(
      language?.flags?.merpUiTechnicalName ?? ""
    ).trim();
    if (flagged) return normalizeCampaignLanguageKey(flagged);

    const visible = normalizeCampaignLanguageKey(language?.name);
    return aliases.get(visible) ?? visible;
  };
}

export function merpRmuCampaignLanguagesFromCultures(
  data,
  { languageCode = contentLanguage() } = {}
) {
  const registry = new Map();

  for (const entry of data?.items ?? []) {
    if (entry?.document?.type !== "culture") continue;
    const starting = entry?.document?.flags?.["merp-ui"]?.languages?.starting ?? [];

    for (const language of starting) {
      if (!language?.name) continue;
      const key = normalizeCampaignLanguageKey(language.name);
      if (!key) continue;

      const signaledOnly =
        language.mode === "signaled" || SIGNAL_ONLY_LANGUAGES.has(key);
      const visibleName = localizedCampaignLanguageName(language, data, {
        languageCode
      });
      const candidate = signaledOnly
        ? {
            name: visibleName,
            spoken: false,
            written: false,
            signaled: true,
            lipReading: false
          }
        : {
            name: visibleName,
            spoken: true,
            written: !ORAL_ONLY_LANGUAGES.has(key),
            signaled: false,
            lipReading: true
          };

      candidate.flags = {
        ...(candidate.flags ?? {}),
        merpUiTechnicalName: language.name
      };

      if (!registry.has(key)) {
        registry.set(key, candidate);
        continue;
      }

      const current = registry.get(key);
      current.spoken ||= candidate.spoken;
      current.written ||= candidate.written;
      current.signaled ||= candidate.signaled;
      current.lipReading ||= candidate.lipReading;
    }
  }

  // This specialised language is independent of the spoken/written culture
  // ranks, so it remains available even before gestural cultural ranks exist.
  for (const [key, name] of SIGNAL_ONLY_LANGUAGES) {
    if (!registry.has(key)) registry.set(key, {
      name, spoken: false, written: false, signaled: true, lipReading: false,
      flags: { merpUiTechnicalName: name }
    });
  }

  return [...registry.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );
}

export async function syncRmuCampaignLanguages(
  data = null,
  {
    notify = false,
    language = contentLanguage()
  } = {}
) {
  if (!game.user?.isGM) return { skipped: true, reason: "not-gm" };
  if (game.system?.id !== "rmu") {
    return { skipped: true, reason: "wrong-system" };
  }

  if (!data) {
    throw new Error(
      "syncRmuCampaignLanguages requires the MERP-RMU dataset."
    );
  }

  const languageCode = language === "en" ? "en" : "fr";
  const generated = merpRmuCampaignLanguagesFromCultures(data, {
    languageCode
  });
  const existing = foundry.utils.deepClone(
    game.settings.get("rmu", "languages") ?? []
  );
  const identify = campaignLanguageIdentityResolver(data);

  const generatedByKey = new Map(
    generated.map((entry) => [identify(entry), entry])
  );

  // Group existing MERP-managed aliases before rebuilding the setting.
  // Old versions could leave both the FR and EN visible forms in the array.
  // They now collapse into one canonical entry per technical language.
  const managedGroups = new Map();
  const unmanaged = [];

  for (const entry of existing) {
    const key = identify(entry);
    const generatedLanguage = generatedByKey.get(key);

    if (!generatedLanguage) {
      unmanaged.push(entry);
      continue;
    }

    const group = managedGroups.get(key) ?? [];
    group.push(entry);
    managedGroups.set(key, group);
  }

  let renamed = 0;
  let flagsUpgraded = 0;
  let duplicatesRemoved = 0;
  let updated = 0;

  const managed = [];

  for (const [key, generatedLanguage] of generatedByKey.entries()) {
    const group = managedGroups.get(key) ?? [];

    // Preserve any extra RMU fields carried by the oldest existing entry,
    // while making MERP-RMU authoritative for presentation/capabilities.
    const base = group[0] ?? {};

    if (group.length > 1) {
      duplicatesRemoved += group.length - 1;
    }

    if (group.length) {
      renamed += group.filter(
        (entry) => entry?.name !== generatedLanguage.name
      ).length;

      flagsUpgraded += group.filter(
        (entry) =>
          entry?.flags?.merpUiTechnicalName !==
          generatedLanguage?.flags?.merpUiTechnicalName
      ).length;
    }

    const next = {
      ...base,
      name: generatedLanguage.name,
      spoken: generatedLanguage.spoken,
      written: generatedLanguage.written,
      signaled: generatedLanguage.signaled,
      lipReading: generatedLanguage.lipReading,
      flags: {
        ...(base.flags ?? {}),
        ...(generatedLanguage.flags ?? {})
      }
    };
    if (group.length && !sameJsonValue(base, next)) updated++;
    managed.push(next);
  }

  // Languages unrelated to MERP-UI are never collapsed or rewritten.
  const merged = [...unmanaged, ...managed];

  // Keep the campaign list deterministic after labels change language.
  merged.sort((a, b) =>
    String(a?.name ?? "").localeCompare(
      String(b?.name ?? ""),
      languageCode,
      { sensitivity: "base" }
    )
  );

  const changed =
    !sameJsonValue(existing, merged);

  if (changed) {
    await game.settings.set("rmu", "languages", merged);
  }

  const added = generated.filter((entry) => {
    const key = identify(entry);
    return !(managedGroups.get(key)?.length);
  });

  const result = {
    language: languageCode,
    generated: generated.length,
    existing: existing.length,
    added: added.length,
    updated,
    matched: generated.length - added.length,
    unchanged: generated.length - added.length - updated,
    renamed,
    flagsUpgraded,
    duplicatesRemoved,
    total: merged.length,
    changed,
    addedNames: added.map((entry) => entry.name)
  };

  if (notify) {
    ui.notifications.info(
      `MERP UI : Langues de Campagne — ${languageCode.toUpperCase()} ` +
      `(${renamed} renommée(s), ${duplicatesRemoved} doublon(s) supprimé(s), ` +
      `${added.length} ajoutée(s), ${merged.length} au total).`
    );
  }

  console.log(
    `${MODULE_ID} | Synchronisation Langues de Campagne`,
    result
  );
  return result;
}

export function actorMerpCulture(actor) {
  // The Culture embedded on an Actor may pre-date the Starting Languages
  // migration. Never require the embedded copy itself to contain language data.
  return [...(actor?.items ?? [])].find((item) => item.type === "culture") ?? null;
}

export function cultureReferenceItem(culture) {
  if (!culture) return null;

  const flags = culture.flags?.[MODULE_ID] ?? {};
  const technicalKey = String(flags.key ?? "").trim();
  const canonicalKey = String(flags.canonicalKey ?? "").trim();

  const worldCultures = (game.items?.contents ?? []).filter((item) =>
    item.type === "culture" &&
    item.getFlag?.(MODULE_ID, "collection") === "merp-rmu"
  );

  // Best identity: exact age-specific MERP-RMU key.
  if (technicalKey) {
    const exact = worldCultures.find((item) =>
      String(item.getFlag?.(MODULE_ID, "key") ?? "") === technicalKey
    );
    if (exact) return exact;
  }

  // Older embedded copies may only retain the canonical culture identity.
  if (canonicalKey) {
    const exactCanonical = worldCultures.find((item) =>
      String(item.getFlag?.(MODULE_ID, "canonicalKey") ?? "") === canonicalKey
    );
    if (exactCanonical) return exactCanonical;
  }

  // Last-resort migration path for very old Actors: match the stable technical
  // culture value before comparing the localized visible name.
  const technicalCulture = String(culture.system?.culture ?? "").trim();
  if (technicalCulture) {
    const technicalMatch = worldCultures.find((item) =>
      String(item.system?.culture ?? "").trim() === technicalCulture
    );
    if (technicalMatch) return technicalMatch;
  }

  return worldCultures.find((item) => item.name === culture.name) ?? null;
}

// Callers that have already resolved the reference may pass it to avoid
// searching the same world Culture collection twice. An omitted argument
// preserves the original standalone lookup behavior.
export function cultureStartingLanguages(culture, reference = undefined) {
  const embedded = culture?.flags?.[MODULE_ID]?.languages;
  if (Array.isArray(embedded?.starting) && ["verified", "contextual-inference"].includes(embedded.sourceStatus)) {
    return embedded.starting;
  }

  const resolvedReference = reference === undefined ? cultureReferenceItem(culture) : reference;
  const referenceLanguages = resolvedReference?.flags?.[MODULE_ID]?.languages;
  if (
    Array.isArray(referenceLanguages?.starting) &&
    ["verified", "contextual-inference"].includes(referenceLanguages.sourceStatus)
  ) {
    return referenceLanguages.starting;
  }

  return [];
}

export function actorLanguageSkillIdentity(item) {
  if (item?.type !== "skill") return null;
  const name = canonicalRmuLanguageSkillName(item);
  if (!name) return null;
  const specialization = String(item.system?.specialization ?? "").trim();
  if (!specialization) return null;
  return `${name}::${normalizeCampaignLanguageKey(specialization)}`;
}

export async function rmuLanguageSkillSources() {
  const { pack, index } = await getRmuCompendiumIndex("rmu.core", [
    "name",
    "type",
    "system.name",
    "system.category",
    "system.specialization",
    "system.specializationType"
  ]);

  if (!pack) throw new Error("Compendium RMU natif introuvable : rmu.core");

  const result = {};
  for (const [skillName, aliases] of Object.entries(RMU_LANGUAGE_SKILL_NAMES)) {
    // Prefer the current native RMU Skill; the legacy names are only a fallback.
    const hit = index.find((entry) =>
      entry.type === "skill" &&
      (entry.name === skillName || entry.system?.name === skillName)
    ) ?? index.find((entry) =>
      entry.type === "skill" &&
      (aliases.includes(entry.name) || aliases.includes(entry.system?.name))
    );
    if (!hit) {
      throw new Error(`Compétence RMU native introuvable : ${skillName}`);
    }
    const document = await pack.getDocument(hit._id);
    if (!document) {
      throw new Error(`Compétence RMU inaccessible : ${skillName} (${hit._id})`);
    }
    result[skillName] = document;
  }
  return result;
}

export function embeddedCultureLanguageSkillData(source, specialization, cultureRanks) {
  const doc = source.toObject();
  delete doc._id;
  delete doc.folder;
  delete doc.ownership;
  delete doc.sort;
  delete doc._stats;

  doc.flags ??= {};
  doc.flags[MODULE_ID] ??= {};
  doc.flags[MODULE_ID].cultureLanguage = true;
  doc.flags[MODULE_ID].cultureLanguageSpecialization = specialization;
  doc.flags.rmu ??= {};
  doc.flags.rmu.origin = { uuid: source.uuid };

  doc.system ??= {};
  doc.system.specialization = specialization;
  doc.system.ranks = Number(doc.system.ranks ?? 0);
  doc.system.cultureRanks = Number(cultureRanks ?? 0);
  doc.system.levelUpRanks = Number(doc.system.levelUpRanks ?? 0);
  doc.system.favorite = false;
  return doc;
}

// RMU 1.4.80 cannot prepare embedded Skills before the first Profession Item:
// its getSkillAttributes() expects profession.professionalSkills to exist.
// Race and Culture are chosen before Profession in the native creation flow.
// Serialize requests from createItem/updateItem (including age-variant updates)
// to avoid two concurrent runs creating the same language Skills.
const cultureLanguageSyncQueue = new WeakMap();

export function syncCultureLanguagesForActor(actor, options = {}) {
  if (!actor || actor.documentName !== "Actor" || actor.type !== "Character") {
    return Promise.resolve({ skipped: true, reason: "not-character" });
  }
  if (![...actor.items].some((item) => item.type === "profession")) {
    return Promise.resolve({ skipped: true, reason: "profession-not-selected" });
  }

  const previous = cultureLanguageSyncQueue.get(actor) ?? Promise.resolve();
  const pending = previous.catch(() => undefined)
    .then(() => syncCultureLanguagesForActorImpl(actor, options));
  cultureLanguageSyncQueue.set(actor, pending);
  void pending.finally(() => {
    if (cultureLanguageSyncQueue.get(actor) === pending) {
      cultureLanguageSyncQueue.delete(actor);
    }
  }).catch(() => undefined);
  return pending;
}

async function syncCultureLanguagesForActorImpl(actor, { notify = false } = {}) {
  // Re-check after awaiting the previous request.  A Profession can have been
  // removed in the meantime while a race/culture replacement is in flight.
  if (![...actor.items].some((item) => item.type === "profession")) {
    return { skipped: true, reason: "profession-not-selected" };
  }

  const culture = actorMerpCulture(actor);
  const cultureReference = cultureReferenceItem(culture);
  const starting = cultureStartingLanguages(culture, cultureReference);
  const desired = new Map();

  for (const language of starting) {
    const specialization = String(language?.name ?? "").trim();
    if (!specialization || language.mode === "signaled") continue;
    const spokenRanks = Number(language.spoken ?? 0);
    const writtenRanks = Number(language.written ?? 0);
    const languageKey = normalizeCampaignLanguageKey(specialization);

    if (spokenRanks > 0) {
      desired.set(
        `Spoken::${languageKey}`,
        { skillName: "Spoken", specialization, cultureRanks: spokenRanks }
      );
    }
    if (writtenRanks > 0) {
      desired.set(
        `Written::${languageKey}`,
        { skillName: "Written", specialization, cultureRanks: writtenRanks }
      );
    }
  }

  const existingLanguageSkills = [...(actor.items ?? [])].filter((item) =>
    item.type === "skill" && Boolean(canonicalRmuLanguageSkillName(item))
  );
  const existingByIdentity = new Map();
  for (const item of existingLanguageSkills) {
    const identity = actorLanguageSkillIdentity(item);
    if (!identity) continue;
    const previous = existingByIdentity.get(identity);
    // When old and current names coexist, retain the RMU-native Skill.
    if (!previous || (
      !["Spoken", "Written"].includes(previous.name) &&
      ["Spoken", "Written"].includes(item.name)
    )) existingByIdentity.set(identity, item);
  }

  // Existing language skills can be checked/updated without reading RMU Core.
  // Fetch source documents only if at least one new skill must be created.
  const needsCreation = [...desired.keys()].some(identity => !existingByIdentity.has(identity));
  const sources = needsCreation ? await rmuLanguageSkillSources() : {};
  const createData = [];
  let updated = 0;
  let cleared = 0;

  for (const [identity, wanted] of desired) {
    const current = existingByIdentity.get(identity);
    if (current) {
      const update = {};
      if (Number(current.system?.cultureRanks ?? 0) !== wanted.cultureRanks) {
        update["system.cultureRanks"] = wanted.cultureRanks;
      }
      if (current.getFlag?.(MODULE_ID, "cultureLanguage") !== true) {
        update[`flags.${MODULE_ID}.cultureLanguage`] = true;
      }
      if (current.getFlag?.(MODULE_ID, "cultureLanguageSpecialization") !== wanted.specialization) {
        update[`flags.${MODULE_ID}.cultureLanguageSpecialization`] = wanted.specialization;
      }
      if (Object.keys(update).length) {
        await current.update(update, { render: false, merpUiCultureLanguageSync: true });
        updated += 1;
      }
      continue;
    }

    createData.push(
      embeddedCultureLanguageSkillData(
        sources[wanted.skillName],
        wanted.specialization,
        wanted.cultureRanks
      )
    );
  }

  const created = createData.length
    ? await actor.createEmbeddedDocuments("Item", createData, {
        render: false,
        merpUiCultureLanguageSync: true
      })
    : [];

  for (const item of existingLanguageSkills) {
    const identity = actorLanguageSkillIdentity(item);
    if (desired.has(identity)) continue;
    if (item.getFlag?.(MODULE_ID, "cultureLanguage") !== true) continue;
    if (Number(item.system?.cultureRanks ?? 0) === 0) continue;

    const personalRanks =
      Number(item.system?.ranks ?? 0) +
      Number(item.system?.levelUpRanks ?? 0);

    if (personalRanks > 0) {
      await item.update(
        { "system.cultureRanks": 0 },
        { render: false, merpUiCultureLanguageSync: true }
      );
    } else {
      await item.delete({ render: false, merpUiCultureLanguageSync: true });
    }
    cleared += 1;
  }

  const result = {
    culture: culture?.name ?? null,
    referenceCulture: cultureReference?.name ?? null,
    embeddedHasStartingLanguages:
      Array.isArray(culture?.flags?.[MODULE_ID]?.languages?.starting) &&
      culture?.flags?.[MODULE_ID]?.languages?.sourceStatus === "verified",
    desired: desired.size,
    created: created.length,
    updated,
    cleared
  };
  if (notify && culture) {
    ui.notifications.info(
      `MERP UI : ${culture.name} — ${result.desired} compétence(s) linguistique(s) synchronisée(s).`
    );
  }
  // Keep actual changes and explicitly requested diagnostics visible, but do
  // not flood the startup console with successful no-op synchronizations.
  if (notify || created.length || updated || cleared) {
    console.log(`${MODULE_ID} | Langues de Culture Actor`, actor.name, result);
  }
  return result;
}

export async function syncCultureLanguagesForAllActors({ notify = false } = {}) {
  if (!game.user?.isGM) return { skipped: true, reason: "not-gm" };
  const actors = (game.actors?.contents ?? []).filter((actor) => actor.type === "Character");
  const results = [];
  for (const actor of actors) {
    results.push(await syncCultureLanguagesForActor(actor));
  }
  if (notify) {
    ui.notifications.info(
      `MERP UI : langues de Culture synchronisées pour ${actors.length} personnage(s).`
    );
  }
  return { actors: actors.length, results };
}

