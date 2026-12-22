/**
 * MERP-UI — Race, Culture and Profession descriptions on RMU Actors,
 * including during character creation.
 * Read-only, on-demand access to MERP compendiums. Never caches large texts
 * in the Actor or changes game rules / the Actor's embedded Item documents.
 * Foundry V14 / RMU 1.4.99, validated by the author.
 */
import { readableText } from "./runtime-utils.js";
import { binaryContentLanguage as lang } from "./localization.js";

const MODULE_ID = "merp-ui";
const TYPES = Object.freeze({
  race: { pack: "merp-ui.merp-rmu-races", fr: "Race", en: "Race" },
  culture: { pack: "merp-ui.merp-rmu-cultures", fr: "Culture", en: "Culture" },
  profession: { pack: "merp-ui.merp-rmu-professions", fr: "Profession", en: "Profession" }
});
const TOOLBAR_CLASS = "merp-ui-identity-reference-links";
const STYLE_ID = "merp-ui-identity-reference-style";
function attachStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const link = document.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  const route = "modules/merp-ui/styles/merp-rmu-identity-reference.css";
  link.href = foundry?.utils?.getRoute?.(route) ?? `/${route}`;
  document.head.append(link);
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", attachStyle, { once: true });
} else attachStyle();

function getRoot(app, html) {
  // ApplicationV2 render hooks can pass partial content. Prefer the full app.
  const element = app?.element?.[0] ?? app?.element;
  const supplied = html?.[0] ?? html;
  const candidate = element instanceof HTMLElement ? element : supplied;
  if (!(candidate instanceof HTMLElement)) return null;
  return candidate.closest(".application, .window-app") ?? candidate;
}
const ACTOR_SHEET_SELECTOR = ".actor-sheet, .rmu-actor-sheet, .character-sheet, .rmu-character-sheet, .rmu.actor, [data-document-class='Actor']";
const ITEM_SHEET_SELECTOR = ".item-sheet, .rmu-item-sheet, .rmu.item, [data-document-class='Item'], [data-document-type='Item']";
const documentNameOf = doc => doc?.documentName ?? doc?.constructor?.documentName;

/** An embedded Item sheet exposes its owning Actor as app.actor too.
 * Resolve the document being edited first, then require a native Actor sheet.
 * Never use our theme marker merp-ui-actor / data-document-name as proof:
 * those can already have been applied to an embedded Item window. */
export function getActorForIdentityToolbar(app, root) {
  if (!app || !root) return null;
  if (root.matches?.(ITEM_SHEET_SELECTOR) || documentNameOf(app.item) === "Item") return null;
  const edited = [app.document, app.object, app.options?.document]
    .find(doc => documentNameOf(doc));
  if (edited && documentNameOf(edited) !== "Actor") return null;
  const declared = app.documentName ?? app.options?.documentName;
  if (declared && declared !== "Actor") return null;

  const actor = edited ?? app.actor ?? app._actor;
  if (documentNameOf(actor) !== "Actor" || String(actor.type).toLowerCase() !== "character") return null;
  const isActorSheet = root.matches?.(ACTOR_SHEET_SELECTOR) ||
    /(?:Actor|Character)Sheet(?:V[12])?$/i.test(app.constructor?.name ?? "");
  return isActorSheet ? actor : null;
}
function cleanKey(value) { return String(value ?? "").trim().toLocaleLowerCase(); }
function ageFor(item) {
  const selected = Number(item.flags?.[MODULE_ID]?.selectedCampaignAge ?? 0);
  if (selected >= 1 && selected <= 4) return String(selected);
  try {
    const configured = Number(game.settings.get(MODULE_ID, "campaignAge"));
    return configured >= 1 && configured <= 4 ? String(configured) : "3";
  } catch { return "3"; }
}
function localizedSummary(base, localized, language) {
  const patch = localized?.[language] ?? {};
  return {
    title: readableText(patch?.name) || readableText(base?.name),
    description: readableText(patch?.system?.description) || readableText(base?.system?.description)
  };
}
function itemOrigin(item) {
  const sources = [
    item?._stats?.compendiumSource,
    item?.flags?.core?.sourceId,
    item?.flags?.rmu?.origin?.uuid
  ];
  return sources.find(s => typeof s === "string" && s.startsWith("Compendium.merp-ui.")) ?? null;
}
function isMerpManaged(item) {
  const flags = item.flags?.[MODULE_ID] ?? {};
  return Boolean(flags.compendiumPack || flags.compendiumSourceKey || itemOrigin(item));
}
async function getCompendiumDoc(item, type) {
  if (!isMerpManaged(item)) return null;
  const configuration = TYPES[type];
  const pack = game.packs.get(configuration.pack);
  if (!pack) return null;

  const uuid = itemOrigin(item);
  if (uuid?.startsWith(`Compendium.${configuration.pack}.`)) {
    try {
      const source = await fromUuid(uuid);
      if (source?.type === item.type) return source;
    } catch (error) {
      console.debug("merp-ui | Impossible de résoudre l'UUID de référence", error);
    }
  }

  const flags = item.flags?.[MODULE_ID] ?? {};
  const sourceKey = cleanKey(flags.compendiumSourceKey || flags.canonicalKey || flags.key);
  const index = await pack.getIndex({
    fields: ["flags.merp-ui.compendiumSourceKey", "flags.merp-ui.canonicalKey", "flags.merp-ui.key"]
  });
  const entries = [...index.values()];
  let found = null;
  if (sourceKey) {
    found = entries.find(row => {
      const meta = row.flags?.[MODULE_ID] ?? {};
      return [meta.compendiumSourceKey, meta.canonicalKey, meta.key,
        row["flags.merp-ui.compendiumSourceKey"]]
        .some(candidate => cleanKey(candidate) === sourceKey);
    });
  }
  if (!found) {
    const name = cleanKey(item.name);
    found = entries.find(row => row.type === type && cleanKey(row.name) === name);
  }
  return found?._id ? await pack.getDocument(found._id) : null;
}

async function descriptionFor(item, type) {
  const language = lang();
  const age = ageFor(item);
  const doc = await getCompendiumDoc(item, type);
  if (doc) {
    const flags = doc.flags?.[MODULE_ID] ?? {};
    const variants = flags.compendiumAgeVariants;
    if (variants && Object.keys(variants).length) {
      const variant = variants[age];
      if (!variant?.document) {
        return { title: doc.name, age, language, description: "", ageUnavailable: true };
      }
      const result = localizedSummary(variant.document, variant.localizations, language);
      return { ...result, age, language, source: "compendium" };
    }
    const result = localizedSummary(doc, flags.compendiumLocalizations, language);
    return { ...result, age, language, source: "compendium" };
  }

  // RMU-native fallback or a missing/permission-restricted MERP compendium.
  return {
    title: item.name,
    description: readableText(item.system?.description),
    age,
    language,
    source: "embedded"
  };
}

async function showDescription(actor, type) {
  const item = actor.items?.find(x => String(x.type).toLowerCase() === type);
  if (!item) return;
  const language = lang();
  const isFr = language === "fr";
  const label = TYPES[type][language];
  try {
    const reference = await descriptionFor(item, type);
    if (reference.ageUnavailable) {
      ui.notifications.warn(isFr
        ? `${label} : description indisponible pour le ${reference.age}e Âge.`
        : `${label}: no description for Age ${reference.age}.`);
      return;
    }
    if (!reference.description) {
      ui.notifications.info(isFr
        ? `${label} : aucun texte descriptif disponible pour « ${item.name} ».`
        : `${label}: no description available for “${item.name}”.`);
      return;
    }
    const title = `${label} — ${reference.title || item.name}`;
    const note = isFr
      ? `Lecture de référence · ${reference.age}e Âge · ${language.toUpperCase()}`
      : `Reference reading · Age ${reference.age} · ${language.toUpperCase()}`;
    const escape = s => String(s).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
    const content = `<div class="merp-ui-identity-reference-body">
      <p class="merp-ui-identity-reference-meta">${escape(note)}</p>
      <div class="merp-ui-identity-reference-text">${reference.description}</div>
    </div>`;
    new foundry.applications.api.DialogV2({
      window: { title },
      classes: ["merp-ui-identity-reference-dialog"],
      position: { width: 830, height: 650 },
      content,
      buttons: [{ action: "close", label: isFr ? "Fermer" : "Close", default: true }]
    }).render({ force: true });
  } catch (error) {
    console.error(`merp-ui | Lecture ${type} impossible`, error);
    ui.notifications.error(isFr
      ? `${label} : impossible de charger la description (voir F12).`
      : `${label}: unable to load description (see F12).`);
  }
}

function placeToolbar(root, toolbar) {
  // Never insert into the Foundry V14 title bar.
  const content = root.matches(".window-content")
    ? root
    : root.querySelector(".window-content");
  if (!(content instanceof HTMLElement)) return false;
  const navigation = content.querySelector(".rmu-navigation");
  const sheetHeader = content.querySelector(
    ".sheet-header, .rmu-actor-header, .rmu-sheet-header"
  );
  if (navigation && !navigation.closest(".window-header")) {
    navigation.insertAdjacentElement("beforebegin", toolbar);
  } else if (sheetHeader && !sheetHeader.closest(".window-header")) {
    sheetHeader.insertAdjacentElement("afterend", toolbar);
  } else {
    content.prepend(toolbar);
  }
  return true;
}

function makeReferenceButton(actor, type) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "merp-ui-identity-reference-button";
  button.dataset.merpIdentityType = type;
  const icon = document.createElement("i");
  icon.className = "fa-solid fa-book-open";
  icon.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  button.append(icon, text);
  button.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    showDescription(actor, type);
  });
  return button;
}

function installLinks(app, html) {
  const root = getRoot(app, html);
  const actor = getActorForIdentityToolbar(app, root);
  if (!actor || !root || game.system?.id !== "rmu") return;

  // The RMU creation flow embeds Race, Culture and Profession one at a time.
  // A toolbar created after Race must be reconciled, not treated as complete.
  const present = Object.keys(TYPES).filter(type =>
    actor.items?.some(item => String(item.type).toLowerCase() === type)
  );
  let toolbar = root.querySelector(`.${TOOLBAR_CLASS}`);
  if (!present.length) {
    toolbar?.remove();
    return;
  }
  if (!toolbar) {
    toolbar = document.createElement("div");
    toolbar.className = TOOLBAR_CLASS;
    toolbar.setAttribute("role", "group");
  }
  toolbar.setAttribute("aria-label", lang() === "fr" ? "Descriptions du personnage" : "Character descriptions");

  // Reuse existing buttons (and their listeners) while adding/removing only
  // identity types whose embedded Items changed. Keep Race/Culture/Profession
  // in their fixed order regardless of the order chosen in the RMU wizard.
  for (const button of toolbar.querySelectorAll("[data-merp-identity-type]")) {
    if (!present.includes(button.dataset.merpIdentityType)) button.remove();
  }
  for (const [index, type] of present.entries()) {
    let button = [...toolbar.children].find(node => node.dataset?.merpIdentityType === type);
    if (!button) button = makeReferenceButton(actor, type);
    const label = lang() === "fr"
      ? `Lire la description : ${TYPES[type].fr}`
      : `Read description: ${TYPES[type].en}`;
    button.setAttribute("aria-label", label);
    button.title = label;
    const text = button.querySelector("span");
    if (text) text.textContent = TYPES[type][lang()];
    // Avoid moving an already correctly ordered node on every render.
    if (toolbar.children[index] !== button) {
      toolbar.insertBefore(button, toolbar.children[index] ?? null);
    }
  }
  placeToolbar(root, toolbar);
}

// Character creation may add embedded Items without a full Actor sheet render.
// Refresh the visible toolbar immediately, without rendering/reopening the
// sheet or altering RMU's Items and creation workflow.
function refreshActorLinksForItem(item) {
  const actor = item?.parent;
  if (actor?.documentName !== "Actor" || actor.type !== "character" ||
      !Object.hasOwn(TYPES, String(item.type).toLowerCase())) return;
  queueMicrotask(() => {
    const apps = new Set(Object.values(ui.windows ?? {}));
    if (actor.sheet?.rendered) apps.add(actor.sheet);
    for (const app of apps) {
      if (getActorForIdentityToolbar(app, getRoot(app))?.id === actor.id) installLinks(app);
    }
  });
}

Hooks.on("renderApplicationV2", installLinks);
Hooks.on("renderActorSheet", installLinks);
Hooks.on("createItem", refreshActorLinksForItem);
Hooks.on("deleteItem", refreshActorLinksForItem);

