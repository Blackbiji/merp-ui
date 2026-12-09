/**
 * French display-only fallback for the existing MERP translation catalogue.
 * Never overwrite a translation supplied by RMU, Spell Law or another module.
 * No document data, list ownership, UUID or spell mechanics are touched.
 */
import { loadModuleJson } from "./json-loader.js";

export function installMissingSpellTranslations(i18n, catalogue, setProperty) {
  const result = {added:0, preserved:0};
  if (i18n?.lang !== "fr" || !i18n.translations || typeof i18n.has !== "function") return result;
  const add = (key, value, untranslatedName=null) => {
    if (typeof value !== "string" || !value.trim()) return;
    if (i18n.has(key, false) && !(untranslatedName && untranslatedName!==value && i18n.localize(key)===untranslatedName)) {result.preserved++;return;}
    setProperty(i18n.translations,key,value);
    result.added++;
  };
  for (const [name,entry] of Object.entries(catalogue?.lists ?? {})) {
    const fr = entry?.fr;
    if (!fr) continue;
    const prefix = `RMU.SpellList.${name}`;
    add(`${prefix}.name`,fr.name,name);
    add(`${prefix}.notes`,fr.notes);
    for (const [spell,translation] of Object.entries(fr.spells ?? {})) {
      add(`${prefix}.spells.${spell}.name`,translation?.name);
      add(`${prefix}.spells.${spell}.description`,translation?.description);
    }
  }
  return result;
}

let pending;
export function installNativeSpellFrenchFallback() {
  if (game.system?.id !== "rmu" || game.i18n?.lang !== "fr" ||
      !game.modules?.get("rmu-spell-law")?.active) return Promise.resolve({added:0,preserved:0});
  return pending ??= loadModuleJson("data/merp-rmu/native-spell-translations.json",{readOnly:true})
    .then(catalogue => {
      const result = installMissingSpellTranslations(game.i18n,catalogue,foundry.utils.setProperty);
      console.info("merp-ui | French spell display fallback",result);
      return result;
    }).catch(error => {
      pending = null;
      console.warn("merp-ui | French spell display fallback unavailable",error);
      return {added:0,preserved:0,error:true};
    });
}
