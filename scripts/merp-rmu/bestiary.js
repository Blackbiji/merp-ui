import { installProfiles, regroupBestiary } from "./creature-native.js";
import { configuredContentLanguage } from "./localization.js";
import { queueCompendiumMaintenance, localizeCompendiumPack } from "./compendium-content.js";

const id = "merp-ui.merp-ui-bestiary";
const labels = { fr: "MERP-ui — Encyclopédie des créatures", en: "MERP-ui — Creature Encyclopaedia" };
const language = () => configuredContentLanguage() === "fr" ? "fr" : "en";
let timer;

async function syncEncyclopaedia() {
  const pack = game.packs.get(id);
  if (!pack) return;
  const lang = language();
  if (pack.metadata.label !== labels[lang]) {
    pack.metadata.label = labels[lang];
    ui.compendium?.render?.({force:true});
  }
  if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id !== game.user.id)) return;

  const folders = [];
  for (const folder of pack.folders.contents) {
    const name = folder.flags?.["merp-ui"]?.names?.[lang];
    if (name && name !== folder.name) folders.push({_id:folder.id,name});
  }
  const index = await pack.getIndex();
  const guide = index.get("d8acf349ed1701d7");
  if (!guide) throw Error("Missing bestiary contents");
  const expected = lang === "fr" ? "Sommaire du bestiaire" : "Bestiary contents";
  if (!folders.length && guide.name === expected && !forceCheck) return;
  forceCheck = true;
  // Preload all pages in one request. Reuse 2.2.7's locale diff and locking rules.
  await pack.getDocuments();
  await localizeCompendiumPack(pack,lang);
  if (folders.length) {
    const locked = pack.locked;
    try {
      if (locked) await pack.configure({locked:false});
      await Folder.updateDocuments(folders,{pack:id,render:false});
    } finally {
      if (locked) await pack.configure({locked:true});
    }
  }
  forceCheck = false;
  const apps = pack.apps instanceof Map ? [...pack.apps.values()] : Object.values(pack.apps ?? {});
  for (const app of apps) if (app.rendered) app.render({force:true});
  ui.compendium?.render?.({force:true});
}

let forceCheck = false;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => queueCompendiumMaintenance(sync).catch(error => {
    console.error("MERP-UI | Bestiary",error);
    ui.notifications.error(language()==="fr" ? "Échec de la synchronisation du bestiaire. Voir la console." : "Bestiary synchronisation failed. See console.");
  }),250);
}
Hooks.once("ready",schedule);
Hooks.on("updateSetting",setting => {
  if (setting.key === "merp-ui.contentLanguage" || setting.key === "core.moduleConfiguration") schedule();
});
Hooks.on("userConnected",schedule);


async function sync() {
  const gm=game.user.isGM && (!game.users.activeGM || game.users.activeGM.id===game.user.id);
  const pack=game.packs.get(id);
  const jobs=[];
  if (gm && pack) jobs.push(["Dossier",()=>regroupBestiary(pack)]);
  jobs.push(["Encyclopédie",syncEncyclopaedia]);
  if (gm) jobs.push(["Bestiaire",()=>installProfiles(language())]);
  for (const [label,run] of jobs) {
    try { await run(); }
    catch (error) {
      console.error("MERP-ui | "+label,error);
      ui.notifications.error("MERP-ui · "+label+" · "+error.message,{permanent:true});
    }
  }
}
