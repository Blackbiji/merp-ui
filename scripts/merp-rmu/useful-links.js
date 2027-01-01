import { packIds } from "./pack-display.js";
import { configuredContentLanguage } from "./localization.js";
import { queueCompendiumMaintenance, localizeCompendiumPack } from "./compendium-content.js";

const parentId=x=>x?.folder?.id??x?.folder??null;
async function regroup(){
  const packs=Array.from(packIds,id=>game.packs.get(id)).filter(Boolean);
  if (!packs.length) return;
  const roots=game.folders.contents.filter(f=>f.type==="Compendium" &&
    /^(?:MERP-ui|MERP-RMU)$/i.test(f.name.trim()));
  const count=f=>packs.filter(p=>parentId(p)===f.id).length;
  roots.sort((a,b)=>count(b)-count(a));
  const main=roots[0]??await Folder.create({name:"MERP-ui",type:"Compendium",sorting:"a"});
  const movedFrom=new Set();
  for(const p of packs){
    const from=parentId(p);
    if(from===main.id || (from && !roots.some(f=>f.id===from))) continue;
    await p.setFolder(main.id);
    if(from) movedFrom.add(from);
  }
  for(const other of roots.slice(1)){
    if(!movedFrom.has(other.id) || other.contents?.length || other.children?.length ||
      game.packs.contents.some(p=>parentId(p)===other.id) ||
      game.folders.contents.some(f=>parentId(f)===other.id)) continue;
    await other.delete({deleteContents:false,deleteSubfolders:false});
  }
  const options={};
  if(main.name!=="MERP-ui") options.name="MERP-ui";
  if(main.sorting!=="a") options.sorting="a";
  if(Object.keys(options).length) await main.update(options);
  if(movedFrom.size || Object.keys(options).length) ui.compendium?.render?.({force:true});
}
async function syncLinks(){
  const pack=game.packs.get("merp-ui.merp-ui-links");
  const lang=configuredContentLanguage()==="fr"?"fr":"en";
  const title=lang==="fr"?"MERP-ui — Liens utiles":"MERP-ui — Useful Links";
  if (pack && pack.metadata.label!==title) {
    pack.metadata.label=title;
    ui.compendium?.render?.({force:true});
  }
  if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id!==game.user.id)) return;
  // Both journals are built separately from the source-driven rules catalogue.
  const rules=game.packs.get("merp-ui.merp-rmu-rules");
  if (rules) await localizeCompendiumPack(rules,lang,["MerpModules0231x","MerpSkillChecks2"]);
  if (!pack) return;
  await regroup();
  await localizeCompendiumPack(pack,lang);
}
function schedule(){
  queueCompendiumMaintenance(syncLinks).catch(e=>console.error("MERP-ui | Links",e));
}
Hooks.once("ready",schedule);
Hooks.on("updateSetting",s=>{if(s.key==="merp-ui.contentLanguage") schedule();});
Hooks.on("userConnected",schedule);
