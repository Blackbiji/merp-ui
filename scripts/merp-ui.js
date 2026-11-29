import "./merp-rmu/talents-sheet-compact.js"; // MERP-UI 2.0.8: actor Talents/Flaws previews
import "./merp-rmu/culture-scroll-preservation.js";
import "./merp-rmu/actor-identity-descriptions.js";
import { buildWebpIconMigrationMap, migrateValueDeep } from "./merp-rmu/icon-path-migration.js";
import { createMerpAssetCatalog } from "./merp-rmu/asset-catalog.js";
import { localizeMerpHerbSheet } from "./merp-rmu/herb-sheet-localization.js";
import { loadCreationLabels } from "./merp-rmu/creation-skill-labels.js";
import { localizeCreationIdentitiesAndTalents } from "./merp-rmu/creation-identity-labels.js";
import { localizeActorSkillRows } from "./merp-rmu/actor-skill-display.js";
import { configuredContentLanguage, contentLanguage, localizeContentValue } from "./merp-rmu/localization.js";
import { registerSettingsUiLocalizationHooks, rerenderSettingsApplications } from "./merp-rmu/settings-ui-localization.js";
import { registerMerpUiCoreSettings } from "./merp-rmu/settings-registration.js";
import { dropcapAsset, observeJournalDropcaps } from "./merp-rmu/journal-dropcaps.js";
import { scheduleItemSheetMetadataLocalization } from "./merp-rmu/item-sheet-metadata.js";
import { applyCreationTalentTypography } from "./merp-rmu/creation-talents-typography.js";
import { localizeDunedainCreationTalentRows } from "./merp-rmu/dunedain-racial-talents.js";
import { installMerpCompendiumAppearanceRecovery } from "./merp-rmu/compendium-appearance-recovery.js";
import { decorateMerpLoreTableWindow } from "./merp-rmu/lore-table-window.js";

const MODULE_ID = "merp-ui";
const CATALOG_PATH = `modules/${MODULE_ID}/assets/catalog.json`;

function installedModuleVersion() {
  return globalThis.game?.modules?.get(MODULE_ID)?.version ?? "unknown";
}

const assetCatalog = createMerpAssetCatalog({
  path: CATALOG_PATH,
  resolveRoute: (path) => foundry?.utils?.getRoute ? foundry.utils.getRoute(path) : path
});
let typographyState = { family: "PragRoman", source: null, loaded: false };

async function resolvePragRomanUrl() {
  const path = `modules/${MODULE_ID}/fonts/PragRoman.ttf?v=${encodeURIComponent(installedModuleVersion())}`;
  return foundry?.utils?.getRoute ? foundry.utils.getRoute(path) : path;
}

async function loadPragRoman({ force = false } = {}) {
  const url = await resolvePragRomanUrl();
  try {
    if (!force && document.fonts.check('16px "PragRoman"')) {
      typographyState = { family: "PragRoman", source: url, loaded: true, reused: true };
      return foundry.utils.deepClone(typographyState);
    }

    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 1024) {
      throw new Error(`Fichier de police anormalement petit (${buffer.byteLength} octets).`);
    }

    const face = new FontFace("PragRoman", buffer, {
      style: "normal",
      weight: "400",
      display: "swap"
    });

    const loadedFace = await face.load();

    for (const existing of [...document.fonts]) {
      if (existing.family.replaceAll('"', "") === "PragRoman" && existing !== loadedFace) {
        document.fonts.delete(existing);
      }
    }

    document.fonts.add(loadedFace);
    await document.fonts.ready;

    typographyState = {
      family: "PragRoman",
      source: url,
      loaded: true,
      bytes: buffer.byteLength,
      status: response.status,
      contentType: response.headers.get("content-type")
    };

    return foundry.utils.deepClone(typographyState);
  } catch (error) {
    typographyState = {
      family: "PragRoman",
      source: url,
      loaded: false,
      error: error?.message ?? String(error)
    };
    console.error(`${MODULE_ID} | Échec du chargement de PragRoman`, error);
    return foundry.utils.deepClone(typographyState);
  }
}

async function diagnosePragRoman() {
  const url = await resolvePragRomanUrl();
  try {
    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    const buffer = await response.arrayBuffer();
    return {
      family: "PragRoman",
      source: url,
      httpOk: response.ok,
      httpStatus: response.status,
      contentType: response.headers.get("content-type"),
      bytes: buffer.byteLength,
      loaded: typographyState.loaded,
      registeredFaces: [...document.fonts]
        .filter((font) => font.family.replaceAll('"', "") === "PragRoman")
        .map((font) => ({
          family: font.family,
          status: font.status,
          style: font.style,
          weight: font.weight
        }))
    };
  } catch (error) {
    return { family: "PragRoman", source: url, httpOk: false, loaded: false, error: String(error) };
  }
}

function getApplicationRoots(app, html) {
  const roots = new Set();

  const htmlRoot = html?.[0] ?? html;
  const appElement = app?.element?.[0] ?? app?.element;

  if (htmlRoot instanceof HTMLElement) roots.add(htmlRoot);
  if (appElement instanceof HTMLElement) roots.add(appElement);

  for (const candidate of [...roots]) {
    const application = candidate.closest?.(".application, .window-app");
    if (application instanceof HTMLElement) roots.add(application);
  }

  return [...roots];
}

function detectApplicationDocument(app, roots = []) {
  const document =
    app?.document ??
    app?.actor ??
    app?.item ??
    app?.journal ??
    app?.object ??
    app?.options?.document ??
    app?.options?.actor;

  const documentName =
    document?.documentName ??
    document?.constructor?.documentName ??
    app?.documentName ??
    app?.options?.documentName;

  const actorType =
    document?.type ??
    app?.actor?.type ??
    app?.document?.type;

  const classText = [
    app?.constructor?.name,
    app?.options?.id,
    ...(app?.options?.classes ?? []),
    ...roots.flatMap((root) => [...root.classList])
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const isActor =
    documentName === "Actor" ||
    Boolean(app?.actor) ||
    classText.includes("actor") ||
    roots.some((root) =>
      root.matches?.(
        '.actor-sheet, .rmu-actor-sheet, .rmu.actor, [data-document-name="Actor"], [data-document-type="Actor"]'
      )
    );

  const isJournal =
    ["JournalEntry", "JournalEntryPage"].includes(documentName) ||
    classText.includes("journal");

  const isItem =
    documentName === "Item" ||
    Boolean(app?.item) ||
    classText.includes("item-sheet");

  return { document, documentName, actorType, isActor, isJournal, isItem };
}



function sortRenderedSkillCategories(root) {
  if (!(root instanceof HTMLElement)) return;
  if (contentLanguage() !== "fr") return;

  for (const tbody of root.querySelectorAll(".rmu-skills-table tbody")) {
    const rows = Array.from(tbody.children).filter((el) => el instanceof HTMLTableRowElement);
    const groupIndexes = rows.map((row, i) => row.matches("tr.rmu-skill-group, tr[data-rmu-skill-group]") ? i : -1).filter((i) => i >= 0);
    if (groupIndexes.length < 2) continue;

    const prefix = rows.slice(0, groupIndexes[0]);
    const blocks = groupIndexes.map((start, idx) => {
      const end = idx + 1 < groupIndexes.length ? groupIndexes[idx + 1] : rows.length;
      const blockRows = rows.slice(start, end);
      const groupRow = blockRows[0];
      const raw = String(groupRow.dataset.rmuSkillGroup ?? groupRow.dataset.rmuCategory ?? groupRow.textContent ?? "").trim();
      const label = String(groupRow.querySelector("td:nth-child(3)")?.textContent ?? raw).replace(/\s*\([^)]*\)\s*$/, "").trim();
      return { rows: blockRows, label };
    });

    blocks.sort((a, b) => a.label.localeCompare(b.label, "fr", { sensitivity: "base", ignorePunctuation: true }));
    const ordered = [...prefix, ...blocks.flatMap(block => block.rows)];
    if (ordered.every((row, i) => rows[i] === row)) continue;
    const frag = document.createDocumentFragment();
    for (const row of prefix) frag.append(row);
    for (const block of blocks) for (const row of block.rows) frag.append(row);
    tbody.append(frag);
  }
}

// Work only on the actual Skills table, not the add-skill dialog. The same
// routine handles labels, specialisations and tooltips so no render pass can
// strip the bilingual names restored by another pass.
const skillDisplayPending = new WeakSet();
function scheduleActorSkillDisplay(app, html) {
  for (const root of getApplicationRoots(app, html)) {
    if (!root.classList.contains("merp-ui-actor")) continue;
    if (!root.querySelector(".rmu-skills-table")) continue;
    const run = () => {
      if (!root.isConnected || skillDisplayPending.has(root)) return;
      skillDisplayPending.add(root);
      localizeActorSkillRows(root, contentLanguage()).then(() => {
        if (contentLanguage() === "fr") sortRenderedSkillCategories(root);
      }).catch(error => console.warn(`${MODULE_ID} | Localisation des compétences`, error))
        .finally(() => skillDisplayPending.delete(root));
    };
    requestAnimationFrame(run);
    setTimeout(run, 150);
    setTimeout(run, 500);
  }
}

function applyThemeClass(app, html) {
  if (!game.settings.get(MODULE_ID, "themeEnabled")) return;

  const roots = getApplicationRoots(app, html);
  const detection = detectApplicationDocument(app, roots);

  if (!detection.isActor && !detection.isJournal && !detection.isItem) return;

  for (const root of roots) {
    root.classList.add("merp-ui");

    if (detection.isActor) {
      root.classList.add("merp-ui-actor");
      root.dataset.documentName = "Actor";

      if (detection.actorType) {
        root.dataset.actorType = String(detection.actorType);
      }
    }

    if (detection.isJournal) root.classList.add("merp-ui-journal");
    if (detection.isItem) root.classList.add("merp-ui-item");
  }

  if (detection.isActor) {
    scheduleRmuActorNeutralization(app, html);
    scheduleActorSkillDisplay(app, html);
    requestAnimationFrame(() => polishRmuActorFirstPage(app, html));

    console.debug(`${MODULE_ID} | Thème Actor appliqué`, {
      app: app?.constructor?.name,
      actorType: detection.actorType,
      roots: roots.map((root) => root.className)
    });
  }
}


const creationObservers = new WeakMap();

function isLikelyCharacterCreationApplication(app, root) {
  if (root.querySelector?.(".rmu-character-creation-main, .rmu-culture-rank-selection-table")) return true;
  // The finished Actor sheet contains Race/Culture/Profession and skill terms too.
  // Its skills have their own bilingual decorator; never run the broad wizard walker there.
  if (root.querySelector?.(".rmu-skills-table")) return false;
  const signature = [
    app?.constructor?.name,
    app?.options?.id,
    app?.options?.tag,
    ...(app?.options?.classes ?? []),
    root?.id,
    root?.className
  ].filter(Boolean).join(" ").toLowerCase();

  if (/character.?creation|creation.?character|character.?builder|level.?up|advancement|development/.test(signature)) {
    return true;
  }

  const text = String(root?.textContent ?? "");
  if (/(?:création de personnage|character creation)/i.test(text) && /talent/i.test(text)) return true;
  const hasCreationTerms = /(Race|Culture|Profession|Development Points|Points de Développement)/i.test(text);
  const hasSkillTerms = /(Skill Category|Professional Skills|Compétences professionnelles|Combat Training)/i.test(text);
  return hasCreationTerms && hasSkillTerms;
}

/**
 * Only mark the RMU character-creation Talent table; its rich HTML headings
 * inherit near-white colors that are unreadable on the table's light background.
 */
function markCreationTalentTables(root) {
  for (const table of root.querySelectorAll("table, [role='table']")) {
    const header = table.querySelector("thead")
      ?? table.querySelector("tr:has(th)")
      ?? table.querySelector("[role='row']");
    const label = String(header?.textContent ?? "").replace(/\s+/g, " ").toLowerCase();
    if (/talent/.test(label) && /tier|rang|niveau/.test(label) && /descript/.test(label)) {
      table.classList.add("merp-ui-creation-talents-table");
    }
  }
}

async function localizeCharacterCreationRoot(app, root) {
  if (!(root instanceof HTMLElement)) return;
  if (!isLikelyCharacterCreationApplication(app, root)) return;
  const language = configuredContentLanguage();
  markCreationTalentTables(root);
  try {
    await localizeDunedainCreationTalentRows(root, language);
    await localizeCreationIdentitiesAndTalents(app, root, language);
  } catch (error) {
    console.warn(`${MODULE_ID} | Localisation des Talents dúnedain indisponible`, error);
  }
  applyCreationTalentTypography(root);
  // The mutation observer must also run in EN for asynchronously rendered tables.
  if (!creationObservers.has(root)) {
    let pending = false;
    const observer = new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        localizeCharacterCreationRoot(app, root).catch((error) =>
          console.error(`${MODULE_ID} | Échec de localisation dynamique de la création`, error)
        );
      });
    });
    observer.observe(root, { childList: true, subtree: true });
    creationObservers.set(root, observer);
  }

  const translations = await loadCreationLabels(language);
  const bilingualRows = await loadCreationLabels(language, { bilingual: true });
  if (!root.isConnected || configuredContentLanguage() !== language) return;
  root.classList.add("merp-ui-character-creation-localized");

  /* Les valeurs, data-* et noms techniques ne sont jamais modifiés. */
  for (const option of root.querySelectorAll("option")) {
    if (option.closest("[data-merp-lore-picker], .merp-whitford-hobbies, .rmu-skills-table")) continue;
    const translated = translations.text(option.textContent);
    if (translated !== option.textContent) {
      if (!option.hasAttribute("value")) option.setAttribute("value",option.value);
      option.textContent = translated;
      option.dataset.merpUiLocalized = "true";
    }
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest("script, style, textarea, option, input, [contenteditable='true'], [data-merp-lore-picker], .merp-whitford-hobbies, .rmu-skills-table, .rmu-header-name-label, .rmu-spec-skill-label, .rmu-spec-detail-title, .merp-ui-creation-talents-table tr[data-item-id], [data-rmu-talent-category]")) {
        return NodeFilter.FILTER_REJECT;
      }
      return node.nodeValue?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });

  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const kind = node.parentElement?.closest(".rmu-culture-rank-selection-table tbody tr")
      ? (node.parentElement.closest("tr").hasAttribute("data-rmu-culture-skill-index") ? "skill" : "category")
      : "auto";
    const translated = (kind === "auto" ? translations : bilingualRows).text(node.nodeValue, kind);
    if (translated !== node.nodeValue) node.nodeValue = translated;
  }

  for (const select of root.querySelectorAll("select")) {
    if (select.closest("[data-merp-lore-picker], .merp-whitford-hobbies, .rmu-skills-table")) continue;
    const opts = Array.from(select.options ?? []);
    if (opts.length < 3) continue;
    const categoryHits = opts.filter((o) => /RMU\.SkillCategory\.|Animaux|Vigilance|Artisanat|Connaissances|Manipulation de Pouvoir|Power Manipulation/i.test(`${o.value} ${o.textContent}`)).length;
    if (categoryHits < Math.max(2, Math.floor(opts.length / 3))) continue;
    const placeholder = opts.filter((o) => !o.value || o.disabled);
    const sortable = opts.filter((o) => o.value && !o.disabled);
    sortable.sort((a, b) => String(a.textContent ?? "").localeCompare(String(b.textContent ?? ""), language, { sensitivity: "base", ignorePunctuation: true }));
    const ordered = [...placeholder, ...sortable];
    // Reparenting an <option> emits childList mutations. Reappending options
    // already in order retriggers our MutationObserver on every animation frame.
    // Only touch the DOM when the order actually needs to change.
    const currentOrder = Array.from(select.options ?? []);
    if (ordered.some((option, index) => currentOrder[index] !== option)) {
      for (const option of ordered) select.append(option);
    }
  }

}

function scheduleCharacterCreationLocalization(app, html) {
  for (const root of getApplicationRoots(app, html)) {
    const run = () => localizeCharacterCreationRoot(app, root).catch((error) =>
      console.error(`${MODULE_ID} | Échec de localisation de la création de personnage`, error)
    );
    requestAnimationFrame(run);
    setTimeout(run, 120);
    setTimeout(run, 450);
  }
}


function parseCssRgb(value) {
  const match = String(value ?? "").match(
    /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/
  );
  if (!match) return null;

  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] === undefined ? 1 : Number(match[4])
  };
}

function luminance({ r, g, b }) {
  return (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
}

function isRmuBlue({ r, g, b, a = 1 }) {
  if (a < 0.15) return false;

  const clearlyBlue =
    b >= 75 &&
    b > r * 1.18 &&
    b > g * 1.06;

  const darkNavy =
    b >= 45 &&
    b > r * 1.35 &&
    b > g * 1.12 &&
    luminance({ r, g, b }) < 120;

  return clearlyBlue || darkNavy;
}

function shouldIgnoreGreyPass(element) {
  return element.matches?.(
    [
      "i",
      "svg",
      "path",
      ".fa",
      ".fas",
      ".far",
      ".fal",
      ".fat",
      ".fad",
      ".fab",
      ".fa-solid",
      ".fa-regular",
      ".fa-brands",
      "[class^='fa-']",
      "[class*=' fa-']",
      ".badge",
      ".tag",
      ".pro",
      ".roy",
      ".success",
      ".danger",
      ".warning"
    ].join(",")
  );
}

function neutralizeRmuActorColors(root) {
  if (!(root instanceof HTMLElement)) return;

  const elements = [root, ...root.querySelectorAll("*")];

  for (const element of elements) {
    if (!(element instanceof HTMLElement) || shouldIgnoreGreyPass(element)) continue;

    const style = getComputedStyle(element);
    const background = parseCssRgb(style.backgroundColor);
    const color = parseCssRgb(style.color);

    if (background && isRmuBlue(background)) {
      const isLargeSurface =
        element.clientWidth > 180 ||
        element.clientHeight > 34 ||
        /header|banner|section|category|group|panel|status|filter|resource/i.test(
          element.className
        );

      element.classList.add(
        isLargeSurface ? "merp-ui-grey-surface" : "merp-ui-grey-surface-soft"
      );
    }

    /*
     * Texte clair sur fond clair : cas observé dans « Traits supplémentaires ».
     * On ne corrige que les éléments textuels de petite taille.
     */
    if (
      color &&
      background &&
      color.a > 0.5 &&
      luminance(color) > 205 &&
      luminance(background) > 165 &&
      element.children.length <= 2
    ) {
      element.classList.add("merp-ui-dark-text");
    }
  }
}

function scheduleRmuActorNeutralization(app, html) {
  const roots = getApplicationRoots(app, html);

  for (const root of roots) {
    if (!root.classList.contains("merp-ui-actor")) continue;

    requestAnimationFrame(() => {
      neutralizeRmuActorColors(root);

      setTimeout(() => neutralizeRmuActorColors(root), 120);
      setTimeout(() => neutralizeRmuActorColors(root), 450);
    });
  }
}


const WEBP_MIGRATION_VERSION = "0.9.10";


function getEmbeddedDocumentFields(document) {
  const metadata = document?.constructor?.metadata?.embedded ?? {};
  return new Set(Object.values(metadata));
}

async function migrateDocumentWebp(document, migrationMap, stats, { dryRun = false } = {}) {
  if (!document?.toObject) return;

  const source = document.toObject();
  const embeddedFields = getEmbeddedDocumentFields(document);

  for (const field of embeddedFields) {
    delete source[field];
  }

  const migrated = migrateValueDeep(source, migrationMap, stats);

  if (migrated.changed) {
    stats.documentsChanged += 1;
    stats.changedDocuments.push({
      documentName: document.documentName,
      name: document.name ?? document.id,
      uuid: document.uuid
    });

    if (!dryRun) {
      const changes = foundry.utils.diffObject(source, migrated.value);
      if (!foundry.utils.isEmpty(changes)) {
        await document.update(changes, {
          diff: true,
          recursive: true,
          render: false,
          merpUiWebpMigration: true
        });
      }
    }
  }

  const embeddedMetadata = document?.constructor?.metadata?.embedded ?? {};

  for (const embeddedName of Object.keys(embeddedMetadata)) {
    let collection;

    try {
      collection = document.getEmbeddedCollection?.(embeddedName);
    } catch {
      collection = null;
    }

    if (!collection) continue;

    for (const embeddedDocument of collection) {
      await migrateDocumentWebp(
        embeddedDocument,
        migrationMap,
        stats,
        { dryRun }
      );
    }
  }
}

function getWorldDocumentCollections() {
  return [
    game.scenes,
    game.actors,
    game.items,
    game.journal,
    game.tables,
    game.cards,
    game.playlists,
    game.macros
  ].filter(Boolean);
}

async function migrateWorldIconsToWebp({
  dryRun = false,
  force = false,
  notify = true
} = {}) {
  if (!game.user?.isGM) {
    throw new Error("La migration WebP doit être lancée par un MJ.");
  }

  if (!assetCatalog.current()) {
    await assetCatalog.load();
  }

  const completedVersion = game.settings.get(
    MODULE_ID,
    "webpMigrationVersion"
  );

  if (!force && !dryRun && completedVersion === WEBP_MIGRATION_VERSION) {
    return {
      skipped: true,
      reason: "already-completed",
      version: completedVersion
    };
  }

  const migrationMap = buildWebpIconMigrationMap(assetCatalog.current());
  const stats = {
    dryRun,
    iconsAvailable: migrationMap.size,
    documentsScanned: 0,
    documentsChanged: 0,
    pathsChanged: 0,
    changedDocuments: [],
    unmatchedPaths: new Set()
  };

  if (notify && !dryRun) {
    ui.notifications.info(
      "MERP UI : migration des icônes PNG vers WebP en cours…"
    );
  }

  for (const collection of getWorldDocumentCollections()) {
    for (const document of collection) {
      stats.documentsScanned += 1;
      await migrateDocumentWebp(document, migrationMap, stats, { dryRun });
    }
  }

  const result = {
    dryRun,
    iconsAvailable: stats.iconsAvailable,
    documentsScanned: stats.documentsScanned,
    documentsChanged: stats.documentsChanged,
    pathsChanged: stats.pathsChanged,
    changedDocuments: stats.changedDocuments,
    unmatchedPaths: [...stats.unmatchedPaths].sort()
  };

  if (!dryRun) {
    await game.settings.set(
      MODULE_ID,
      "webpMigrationVersion",
      WEBP_MIGRATION_VERSION
    );

    if (notify) {
      const message = stats.pathsChanged
        ? `MERP UI : ${stats.pathsChanged} chemin(s) d’icône mis à jour dans ${stats.documentsChanged} document(s).`
        : "MERP UI : aucun ancien chemin PNG à migrer.";

      ui.notifications.info(message);
    }
  }

  console.log(`${MODULE_ID} | Résultat migration WebP`, result);
  return result;
}


function normalizeMerpUiLabel(text) {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/[:.]+$/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function findNearestRow(element, root) {
  let current = element;

  while (
    current &&
    current !== root &&
    current.parentElement !== root
  ) {
    const parent = current.parentElement;
    if (!parent) break;

    const rect = parent.getBoundingClientRect();
    const childCount = parent.children.length;

    if (
      childCount >= 2 &&
      rect.width >= 100 &&
      rect.height <= 55
    ) {
      return parent;
    }

    current = parent;
  }

  return element.parentElement;
}

function findTextElement(root, acceptedLabels) {
  const accepted = new Set(
    acceptedLabels.map((label) => normalizeMerpUiLabel(label))
  );

  return [...root.querySelectorAll(
    "label, span, div, p, strong, em, button, input"
  )].find((element) => {
    if (!(element instanceof HTMLElement)) return false;

    const value =
      element instanceof HTMLInputElement
        ? element.value
        : element.textContent;

    return accepted.has(normalizeMerpUiLabel(value));
  }) ?? null;
}

function tagPrimaryResourceStack(root) {
  const definitions = [
    { key: "pv", labels: ["PV"] },
    { key: "pp", labels: ["PP"] },
    { key: "vdb", labels: ["VDB"] },
    { key: "initiative", labels: ["Initiative"] }
  ];

  const rows = [];

  for (const definition of definitions) {
    const label = findTextElement(root, definition.labels);
    if (!label) continue;

    const row = findNearestRow(label, root);
    if (!(row instanceof HTMLElement)) continue;

    row.classList.add("merp-ui-resource-row");
    label.classList.add("merp-ui-resource-label");
    label.dataset.merpUiResource = definition.key;

    const valueCandidate = [...row.children].find((child) => {
      return (
        child !== label &&
        !child.contains(label) &&
        child instanceof HTMLElement
      );
    });

    if (valueCandidate instanceof HTMLElement) {
      valueCandidate.classList.add("merp-ui-resource-value");
    }

    rows.push(row);
  }

  if (rows.length < 3) return;

  let commonParent = rows[0].parentElement;
  while (
    commonParent &&
    !rows.every((row) => commonParent.contains(row))
  ) {
    commonParent = commonParent.parentElement;
  }

  if (commonParent instanceof HTMLElement) {
    commonParent.classList.add(
      "merp-ui-primary-resource-stack",
      "merp-ui-actor-header-polish"
    );
  }
}

function tagActorHeaderFields(root) {
  const actorName = findTextElement(root, [
    root.closest?.(".application")?.querySelector?.(".window-title")?.textContent ?? ""
  ]);

  const nameInput = [...root.querySelectorAll('input[type="text"]')].find(
    (input) => input.value === root.closest?.(".application")?.document?.name
  );

  if (nameInput instanceof HTMLElement) {
    nameInput.classList.add("merp-ui-actor-name-field");
  }

  const sizeLabels = ["Minuscule", "Petit", "Moyen", "Grand", "Énorme", "Gigantesque"];
  const sizeField = findTextElement(root, sizeLabels);
  if (sizeField instanceof HTMLElement) {
    sizeField.classList.add("merp-ui-actor-size-field");
  }

  const levelButton = findTextElement(root, ["Changement de Niveau"]);
  if (levelButton instanceof HTMLElement) {
    const button = levelButton.closest("button") ?? levelButton;
    button.classList.add("merp-ui-level-change-button");
  }

  const levelLabel = findTextElement(root, ["Niveau"]);
  if (levelLabel instanceof HTMLElement) {
    levelLabel.classList.add("merp-ui-level-label");
    const row = findNearestRow(levelLabel, root);
    row?.classList?.add("merp-ui-actor-header-polish");
  }

  const xpLabel = findTextElement(root, ["PX"]);
  if (xpLabel instanceof HTMLElement) {
    xpLabel.classList.add("merp-ui-level-label");
  }
}

function tagSupplementaryTraits(root) {
  const heading = findTextElement(root, [
    "Traits supplémentaires",
    "Traits Supplementaires",
    "Additional Traits"
  ]);

  if (!(heading instanceof HTMLElement)) return;

  let section = heading.closest(
    "section, article, fieldset, .panel, .section, .category, .group"
  );

  if (!(section instanceof HTMLElement)) {
    section = heading.parentElement?.parentElement ?? heading.parentElement;
  }

  if (!(section instanceof HTMLElement)) return;

  section.classList.add("merp-ui-supplementary-traits");

  const rows = [...section.querySelectorAll(
    ".form-group, .form-field, .field, .property, .trait, .trait-row, dl > div"
  )];

  for (const row of rows) {
    if (!(row instanceof HTMLElement)) continue;

    const children = [...row.children].filter(
      (child) => child instanceof HTMLElement
    );

    if (children.length < 2) continue;

    row.classList.add("merp-ui-trait-row");
    children[0].classList.add("merp-ui-trait-label");
    children[1].classList.add("merp-ui-trait-value");
  }

  /*
   * Fallback pour les structures sans classes sémantiques :
   * on détecte les couples label/valeur voisins.
   */
  if (!section.querySelector(".merp-ui-trait-row")) {
    const labels = [...section.querySelectorAll("label, dt")];

    for (const label of labels) {
      if (!(label instanceof HTMLElement)) continue;

      const row = findNearestRow(label, section);
      if (!(row instanceof HTMLElement)) continue;

      const children = [...row.children].filter(
        (child) => child instanceof HTMLElement
      );
      if (children.length < 2) continue;

      row.classList.add("merp-ui-trait-row");
      children[0].classList.add("merp-ui-trait-label");
      children[1].classList.add("merp-ui-trait-value");
    }
  }
}

function polishRmuActorFirstPage(app, html) {
  const roots = getApplicationRoots(app, html);

  for (const root of roots) {
    if (!root.classList.contains("merp-ui-actor")) continue;

    root.classList.add("merp-ui-actor-header-polish");
    tagPrimaryResourceStack(root);
    tagActorHeaderFields(root);
    tagSupplementaryTraits(root);
  }
}



let merpRmuLanguageModulePromise = null;

async function requestMerpRmuContentLanguageDirect(value, options = {}) {
  const normalized = value === "en" ? "en" : "fr";

  // Fast path when the content module has already exposed its API.
  const exposed = globalThis.MERPUI?.requestContentLanguage;
  if (typeof exposed === "function") {
    return exposed(normalized, options);
  }

  // Timing-safe path: import the actual content module directly instead of
  // depending on global exposure order between Foundry module entry points.
  merpRmuLanguageModulePromise ??= import(
    "./merp-rmu-content.js"
  );

  const contentModule = await merpRmuLanguageModulePromise;
  const direct = contentModule?.requestMerpRmuContentLanguageChange;
  if (typeof direct !== "function") {
    throw new Error(
      "requestMerpRmuContentLanguageChange() is unavailable from merp-rmu-content.js"
    );
  }

  const result = await direct(normalized, options);
  rerenderSettingsApplications();
  return result;
}

registerSettingsUiLocalizationHooks();

Hooks.once("init", () => {
  registerMerpUiCoreSettings({
    onLanguageChange: (value) => requestMerpRmuContentLanguageDirect(value, {
      notify: true,
      reason: "setting-onchange"
    })
  });
});

Hooks.once("ready", async () => {
  typographyState = await loadPragRoman({ force: true });
  try { await assetCatalog.load(); } catch (error) { console.error(error); }

  globalThis.MERPUI = {
    ...(globalThis.MERPUI ?? {}),
    version: installedModuleVersion,
    catalog: () => foundry.utils.deepClone(assetCatalog.current()),
    reload: async () => {
      await assetCatalog.load({ refresh: true });
      return foundry.utils.deepClone(assetCatalog.current());
    },
    icon: (query, name = null) => assetCatalog.getIconPath(query, name),
    assetPath: (type, query) => assetCatalog.getAssetPath(type, query),
    dropcap: (letter) => dropcapAsset(letter),
    border: (query) => assetCatalog.getAssetPath("borders", query),
    divider: (query) => assetCatalog.getAssetPath("dividers", query),
    ornament: (query) => assetCatalog.getAssetPath("ornaments", query),
    frame: (query) => assetCatalog.getAssetPath("frames", query),
    parchment: (query) => assetCatalog.getAssetPath("parchment", query),
    find: (type, query) => foundry.utils.deepClone(assetCatalog.findAsset(type, query)),
    search: (query, type = null) => foundry.utils.deepClone(assetCatalog.searchAssets(query, type)),
    category: (type, category) => foundry.utils.deepClone(
      assetCatalog.category(type, category)
    ),
    defaultIconSize: () => game.settings.get(MODULE_ID, "defaultIconSize"),
    contentLanguage: () => contentLanguage(),
    localizeContent: (value, options = {}) => localizeContentValue(value, options),
    loadTypography: (options = {}) => loadPragRoman(options),
    typography: () => foundry.utils.deepClone(typographyState),
    diagnoseTypography: diagnosePragRoman,
    migrateWebP: (options = {}) => migrateWorldIconsToWebp(options),
    previewWebPMigration: () => migrateWorldIconsToWebp({
      dryRun: true,
      force: true,
      notify: false
    })
  };

  console.log(`${MODULE_ID} | Version ${installedModuleVersion()} chargée — PragRoman ${typographyState.loaded ? "active" : "en échec"}`);

  // Skip obsolete PNG-to-WebP migration when no WebP icons exist.
  const hasWebpIcons = (assetCatalog.current()?.assets?.icons ?? [])
    .some(icon => /\.webp$/i.test(String(icon?.path ?? "")));

  if (game.user?.isGM && hasWebpIcons) {
    try {
      await migrateWorldIconsToWebp();
    } catch (error) {
      console.error(`${MODULE_ID} | Échec de la migration WebP`, error);
      ui.notifications.error(
        "MERP UI : la migration WebP a rencontré une erreur. Consultez la console F12."
      );
    }
  }
});


function prepareJournalDropcaps(app, html) {
  if (!game.settings.get(MODULE_ID, "themeEnabled")) return;
  const roots = getApplicationRoots(app, html);
  if (!detectApplicationDocument(app, roots).isJournal) return;
  // L'application complète (et non une partie temporaire) persiste durant
  // les changements de pages V13/V14.
  const applicationRoot = app?.element?.[0] ?? app?.element ??
    roots.find((root) => root.matches?.(".application, .window-app")) ?? roots[0];
  if (applicationRoot instanceof HTMLElement) observeJournalDropcaps(applicationRoot);
}

Hooks.on("renderJournalSheet", applyThemeClass);
Hooks.on("renderJournalEntrySheet", applyThemeClass);
Hooks.on("renderJournalTextPageSheet", applyThemeClass);
Hooks.on("renderJournalSheet", prepareJournalDropcaps);
Hooks.on("renderJournalEntrySheet", prepareJournalDropcaps);
Hooks.on("renderJournalTextPageSheet", prepareJournalDropcaps);
Hooks.on("renderJournalEntryPageTextSheet", prepareJournalDropcaps);

Hooks.on("renderItemSheet", applyThemeClass);

Hooks.on("renderActorSheet", applyThemeClass);
Hooks.on("renderActorSheetV2", applyThemeClass);
Hooks.on("renderCreatureSheet", applyThemeClass);
Hooks.on("renderRMUActorSheet", applyThemeClass);
Hooks.on("renderRMUCharacterSheet", applyThemeClass);
Hooks.on("renderRMUCreatureSheet", applyThemeClass);


Hooks.on("renderApplicationV2", (app, html) => {
  applyThemeClass(app, html);
  prepareJournalDropcaps(app, html);
  scheduleCharacterCreationLocalization(app, html);
});

/* Compatibilité avec les assistants RMU encore fondés sur Application v1. */
Hooks.on("renderApplication", (app, html) => {
  scheduleCharacterCreationLocalization(app, html);
});


Hooks.on("renderApplicationV2", (app, html) => localizeMerpHerbSheet(app, html, getApplicationRoots));
Hooks.on("renderApplication", (app, html) => localizeMerpHerbSheet(app, html, getApplicationRoots));

/**
 * Translate Item sheet chrome in the MERP-RMU content language (FR/EN).
 * This does not depend on the Foundry UI language and never updates Item data.
 */
// RC5: match the main description title to the paragraph font on all eight
// MERP-RMU Skills, while styling intertitles only on the two longer Skills.
// Match known FR/EN headings to leave RMU's other sheet controls alone.
const MERP_SKILL_DESCRIPTION_TITLES = {
  "healing-song-blood": ["Chant du Sang (Blood Songs)", "Blood Songs"],
  "healing-song-bone": ["Chant des Os (Bone Songs)", "Bone Songs"],
  "healing-song-cleansing": ["Chant de Purification (Cleansing Songs)", "Cleansing Songs"],
  "healing-song-muscle": ["Chant des Muscles, Tendons et Ligaments (Muscle/Tendon/Ligament Songs)", "Muscle/Tendon/Ligament Songs"],
  "healing-song-sensory": ["Chant des Sens (Sensory Songs)", "Sensory Songs"],
  "healing-song-strengthening": ["Chant de Fortification (Strengthening Songs)", "Strengthening Songs"],
  "healing-songs": ["Chants de Guérison (Healing Songs)", "Healing Songs"],
  "yavannas-song": ["Chant de Yavanna (Yavanna’s Song)", "Yavanna's Song"]
};
const normalizeMerpSkillHeading = (value) =>
  String(value ?? "").replace(/\s+/g, " ").trim().replace(/[’‘]/g, "'").toLocaleLowerCase();

const MERP_LONG_SKILL_HEADINGS = {
  "healing-songs": new Set([
    "spécialisations", "specializations", "résolution", "resolution",
    "modificateurs", "modifiers", "table des chants de guérison", "healing songs table"
  ]),
  "yavannas-song": new Set([
    "un chant de chœurs", "a song of choirs", "résolution", "resolution",
    "modificateurs", "modifiers", "table du chant de yavanna", "yavanna's song table"
  ])
};

function polishMerpSpecialSkillIntertitles(item, root) {
  if (item?.documentName !== "Item" || item?.type !== "skill" || !root?.querySelectorAll) return 0;
  const flags = item.flags?.["merp-ui"] ?? {};
  const key = flags.compendiumSourceKey ?? flags.key;
  const mainTitles = MERP_SKILL_DESCRIPTION_TITLES[key];
  if (!mainTitles) return 0;
  const mainMatches = new Set(mainTitles.map(normalizeMerpSkillHeading));
  const allowed = MERP_LONG_SKILL_HEADINGS[key];

  let count = 0;
  for (const heading of root.querySelectorAll("h1, h2, h3")) {
    const title = normalizeMerpSkillHeading(heading.textContent);
    const isMainTitle = heading.matches("h1");
    if (isMainTitle ? !mainMatches.has(title) : !allowed?.has(title)) continue;

    // Prefer the nearest rich-text container. Do not use fonts from sheet controls.
    const content = heading.closest(
      ".editor-content, .ProseMirror, .prosemirror, .rmu-prose-editor, .description"
    ) ?? heading.parentElement;
    const paragraph = [...(content?.querySelectorAll("p") ?? [])]
      .find(p => String(p.textContent ?? "").trim().length >= 30);
    if (!paragraph) continue;

    const bodyStyle = getComputedStyle(paragraph);
    const bodyPx = Number.parseFloat(bodyStyle.fontSize);
    if (!Number.isFinite(bodyPx) || bodyPx < 10 || bodyPx > 25) continue;

    // Inline priorities override RMU's editor heading defaults without changing
    // the body text or any stored Skill content, in either content language.
    heading.style.setProperty("font-size", (bodyPx + (isMainTitle ? 4 : 2)).toFixed(1) + "px", "important");
    heading.style.setProperty("font-family", bodyStyle.fontFamily, "important");
    heading.style.setProperty("font-weight", "700", "important");
    heading.style.setProperty("font-variant", "normal", "important");
    heading.style.setProperty("text-transform", "none", "important");
    heading.style.setProperty("letter-spacing", "normal", "important");
    heading.style.setProperty("line-height", "1.25", "important");
    heading.style.setProperty("margin", isMainTitle ? "7px 0 8px" : "10px 0 5px", "important");
    count++;
  }
  return count;
}

const itemIntertitlePasses = new WeakMap();
function localizeRmuItemSheetChrome(app, html) {
  const roots = getApplicationRoots(app, html);
  const application = detectApplicationDocument(app, roots);
  if (!application.isItem || application.documentName === "Actor" ||
      application.documentName === "JournalEntry" || application.documentName === "JournalEntryPage") return;
  const root = roots.find(element => element.matches?.(".application, .window-app")) ?? roots[0];
  if (!root) return;
  scheduleItemSheetMetadataLocalization(root, contentLanguage, application.document);
  // Item rich-text editors may appear after the initial render.
  // A new render supersedes pending typography passes for the same window.
  const pass = {};
  itemIntertitlePasses.set(app, pass);
  const restyle = () => {
    if (itemIntertitlePasses.get(app) !== pass || !root.isConnected) return;
    polishMerpSpecialSkillIntertitles(application.document, root);
  };
  requestAnimationFrame(restyle);
  setTimeout(restyle, 140);
  setTimeout(restyle, 420);
}
Hooks.on("renderApplicationV2", localizeRmuItemSheetChrome);
Hooks.on("renderApplication", localizeRmuItemSheetChrome);
Hooks.on("renderItemSheet", localizeRmuItemSheetChrome);

// The MERP-RMU content language is independent from Foundry's UI language.
// Re-translate chrome on already open Item windows after a FR/EN setting switch.
// Existing windows are not reopened and their form values remain untouched.
Hooks.on("updateSetting", (setting) => {
  if (setting?.key !== `${MODULE_ID}.contentLanguage`) return;
  queueMicrotask(() => {
    for (const app of Object.values(ui?.windows ?? {})) {
      const roots = getApplicationRoots(app, app?.element);
      const application = detectApplicationDocument(app, roots);
      if (!application.isItem || application.isActor || application.isJournal) continue;
      const root = roots.find(el => el.matches?.(".application, .window-app")) ?? roots[0];
      if (root) scheduleItemSheetMetadataLocalization(root, contentLanguage, application.document);
    }
  });
});


// One guarded owner for Compendium appearance, also installed by the content
// entry point independently of this visual entry point.
installMerpCompendiumAppearanceRecovery();

// Restore the same parchment, PragRoman and ink treatment to the native
// RollTable *document window*. Browser theming alone does not style it.
// Only MERP-UI's Creature Lore tables are affected; no document edits.
function themeMerpLoreTableWindow(app, html) {
  decorateMerpLoreTableWindow(app, getApplicationRoots(app, html), contentLanguage());
}
Hooks.on("renderApplicationV2", themeMerpLoreTableWindow);
Hooks.on("renderApplication", themeMerpLoreTableWindow);
Hooks.on("renderRollTableSheet", themeMerpLoreTableWindow);

// The MERP-UI setting can change while a Lore table is open.
// Repaint the titles in place; never persist a translated RollTable name.
Hooks.on("updateSetting", (setting) => {
  if (setting?.key !== `${MODULE_ID}.contentLanguage`) return;
  queueMicrotask(() => {
    for (const openApp of Object.values(ui?.windows ?? {})) {
      themeMerpLoreTableWindow(openApp, openApp?.element);
    }
  });
});
