import { equivalentJournalHtml } from "./html-equivalence.js";

// The native currency registry and its six canonical English source Items
// remain unchanged. Only the two display fields of these exact pack IDs
// are localized. Never touch stackType, exchange, quantity or other data.
export const COIN_PACK = "merp-ui.merp-rmu-coins";
const translations = [
  ["Bjop5DcjJ8Jy6wxM", "mithril", "mp", "Mithril Piece", "Pièce de mithril",
    "A mithril coin, rare and seldom seen outside great treasuries.",
    "Une pièce de mithril, rare et que l’on ne rencontre guère en dehors des grands trésors."],
  ["jrATP5Dz0ft5g96a", "gold", "gp", "Gold Piece", "Pièce d’or",
    "A gold coin. Its worth rests chiefly on the gold it holds, its weight and its purity; a familiar mint mark eases trade, while a foreign one may need to be examined.",
    "Une pièce d’or. Sa valeur repose principalement sur l’or qu’elle contient, son poids et sa pureté ; la marque d’un atelier monétaire connu facilite les échanges, tandis qu’une marque étrangère peut nécessiter un examen."],
  ["XMuqFC4BrGixewxs", "silver", "sp", "Silver Piece", "Pièce d’argent",
    "A silver coin, the common measure of prices. Rohirrim markets deal particularly in silver.",
    "Une pièce d’argent, l’unité de référence habituelle des prix. Sur les marchés des Rohirrim, les échanges se font notamment en argent."],
  ["DKOpvWC1OOnysrSs", "bronze", "bp", "Bronze Piece", "Pièce de bronze",
    "A bronze coin for everyday purchases in towns and at fairs.",
    "Une pièce de bronze utilisée pour les achats courants dans les villes et les foires."],
  ["emcL7Ldvvwz3XEIc", "copper", "cp", "Copper Piece", "Pièce de cuivre",
    "A copper coin for small purchases.",
    "Une pièce de cuivre utilisée pour les petits achats."],
  ["UyZp5WuJKHYThL4v", "tin", "tp", "Tin Piece", "Pièce d’étain",
    "A tin coin, the smallest coin in use.",
    "Une pièce d’étain, la monnaie de plus faible valeur en circulation."]
];
const definitions = new Map(translations.map(([id, key, stackType, en, fr, enText, frText]) => [id, {
  key: `coin-${key}`, stackType, en: {name: en, description: `<p>${enText}</p>`},
  fr: {name: fr, description: `<p>${frText}</p>`}
}]));

/** A pure update plan, limited to module-owned canonical coin documents. */
export function planCoinLocaleUpdate(source, language) {
  const def = definitions.get(source?._id);
  const flags = source?.flags?.["merp-ui"];
  if (!def || source?.type !== "coin" || source.system?.stackType !== def.stackType ||
      flags?.key !== def.key || flags?.collection !== "merp-rmu-coins") return null;
  const wanted = def[language === "fr" ? "fr" : "en"];
  const patch = {};
  // Leave explicit custom edits untouched; both canonical locales are known.
  if ([def.fr.name, def.en.name].includes(source.name) && source.name !== wanted.name) patch.name = wanted.name;
  if ([def.fr.description, def.en.description].some(html => equivalentJournalHtml(source.system.description, html)) &&
      !equivalentJournalHtml(source.system.description, wanted.description)) patch["system.description"] = wanted.description;
  return patch;
}

/** The caller serializes this with the existing MERP compendium queue. */
export async function localizeCoinCompendium(pack, language) {
  if (!pack || pack.collection !== COIN_PACK) return {skipped: true, reason: "missing-pack"};
  const result = {language: language === "fr" ? "fr" : "en", scanned: 0, updated: 0, missing: [], mismatched: []};
  const planned = [];
  for (const id of definitions.keys()) {
    const item = await pack.getDocument(id);
    if (!item) { result.missing.push(id); continue; }
    const patch = planCoinLocaleUpdate(item.toObject(), result.language);
    if (patch === null) { result.mismatched.push(id); continue; }
    result.scanned++;
    if (Object.keys(patch).length) planned.push({item, patch});
  }
  if (!planned.length) return result;
  const wasLocked = Boolean(pack.locked ?? pack.metadata?.locked);
  if (wasLocked && typeof pack.configure !== "function") throw Error("Cannot unlock the MERP coin compendium");
  if (wasLocked) await pack.configure({locked: false});
  try {
    for (const {item, patch} of planned) {
      await item.update(patch, {render: false, merpUiCompendiumPackMaintenance: true});
      result.updated++;
    }
  } finally {
    if (wasLocked) await pack.configure({locked: true});
  }
  return result;
}

/** Isolate hook wiring from Foundry globals for regression tests. */
export function registerCoinLocalizationHooks({hooks, getGame, getLanguage, queue, report = () => {}, onError = () => {}}) {
  const request = () => {
    const game = getGame();
    if (!game?.ready || !game.user?.isGM) return;
    const activeGM = game.users?.activeGM;
    if (activeGM && activeGM.id !== game.user.id) return;
    return queue(async () => {
      const current = getGame();
      if (!current?.user?.isGM || (current.users?.activeGM && current.users.activeGM.id !== current.user.id)) return;
      const pack = current.packs?.get(COIN_PACK);
      const result = await localizeCoinCompendium(pack, getLanguage());
      if (result.updated || result.missing?.length || result.mismatched?.length) report(result, pack);
      return result;
    }).catch(onError);
  };
  hooks.once("ready", request);
  hooks.on("updateSetting", setting => {
    if (setting?.key === "merp-ui.contentLanguage") return request();
  });
}
