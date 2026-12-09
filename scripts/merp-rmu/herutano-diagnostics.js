import { loadModuleJson } from "./json-loader.js";
import { limitedBaseSpellListsOnActor, merpPrimeStatsForProfession, filterLimitedBaseSpellListChoices } from "./creation-rules.js";

/** Read-only audit: no document creation, deletion, update or official pack edits. */
export async function auditHerutano(actor = null) {
  const manifest = await loadModuleJson("source/compendiums/content-sync-manifest.json");
  const catalogue = await loadModuleJson("data/merp-rmu/khazad.json");
  const pack = game.packs.get("merp-ui.merp-rmu-spell-lists");
  const index = pack ? [...await pack.getIndex({fields:["system.profession","system.realms","system.listType","flags.merp-ui.key","flags.merp-ui.compendiumSourceKey"]})] : [];
  const world = [...(game.items ?? [])].filter(item => item.type === "spell-list");
  const candidates = manifest.packs.find(p => p.name === "merp-rmu-spell-lists").sources.filter(s => s.key.startsWith("herutano-"));
  const native = catalogue.rmuNativeSpellLists.find(d => d.key === "herutano-meditative-healing");
  const matchesKey = (item,key) => [item.flags?.["merp-ui"]?.key,item.flags?.["merp-ui"]?.compendiumSourceKey].includes(key);
  const rows = candidates.map(s => {
    const found = index.find(item => item._id === s.id);
    return {key:s.key, name:found?.name ?? "(missing)", uuid:found ? "Compendium."+pack.collection+".Item."+s.id : null, pack:!!found, worldCopies:world.filter(item=>matchesKey(item,s.key)).length, status:found && found.system?.profession==="Herutano" && found.system?.realms==="Mentalism" && found.system?.listType==="Base" ? "OK" : "CHECK"};
  });
  const mirrors = world.filter(item=>matchesKey(item,"herutano-meditative-healing"));
  rows.push({key:"herutano-meditative-healing",name:mirrors.map(x=>x.name).join(", ") || native?.targetName || "Meditative Healing",uuid:mirrors[0]?.uuid??null,pack:false,worldCopies:mirrors.length,status:mirrors.length===1?"PROVISIONAL":"CHECK — no unique world mirror"});
  const options = rows.map(r=>({name:r.key,_spellListUuid:r.uuid}));
  const simulated = Array.from({length:7},(_,n)=>{
    const a={items:[{type:"profession",name:"Herutano"},...options.slice(0,n).map((o,i)=>({id:String(i),type:"skill",name:"Base Spell List",system:{specialization:o.name}}))]};
    return {chosen:n,available:filterLimitedBaseSpellListChoices([{profession:"Herutano",spellLists:options}],a,{skill:{category:"Spellcasting",name:"Base"}})[0].spellLists.length};
  });
  let manifestVersion = null;
  try {
    const route = foundry.utils.getRoute("modules/merp-ui/module.json");
    const response = await fetch(route,{cache:"no-store",credentials:"same-origin"});
    if (response.ok) manifestVersion = (await response.json()).version;
  } catch (error) { console.warn("MERP-UI | manifest version check",error); }
  const report={version:game.modules.get("merp-ui")?.version,manifestVersion,primeStats:merpPrimeStatsForProfession({profession:"Herutano"}),configuredCandidates:rows.length,packCandidates:rows.filter(r=>r.pack).length,provisionalHealingMirrorCount:mirrors.length,actor:actor?.name??null,actorBaseLists:actor?limitedBaseSpellListsOnActor(actor).length:null,rows,simulated};
  console.table(rows);
  console.table(simulated);
  console.log("MERP-UI | Herutano read-only audit",report);
  return report;
}
