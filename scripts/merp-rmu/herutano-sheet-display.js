import { loadModuleJson } from './json-loader.js';

// Translate presentation only. RMU retains the original units and mechanical values.
const PARAMETERS = Object.freeze({
  '1 dose':'1 dose','1 item':'1 objet','1 machine':'1 machine','1 object':'1 objet',
  '1 rod':'1 baguette longue','1 staff':'1 bâton','1 wand':'1 baguette','1 weapon':'1 arme',
  caster:'lanceur',self:'soi-même',touch:'toucher',"50'":'50 pieds',
  '1 attack':'1 attaque','1 min/lvl':'1 min/niv','1 parry':'1 parade','1 rnd':'1 round',
  '24 hours':'24 heures','24 hrs':'24 heures','--':'--'
});
export function herutanoSheetSource(item, root, entries) {
  if (item) {
    if (item.type !== 'spell-list' || item.system?.profession !== 'Herutano') return null;
    const flags=item.flags?.['merp-ui'] ?? {};
    const key=flags.compendiumSourceKey ?? flags.key;
    return entries.find(e=>e.key===key) ?? null;
  }
  const heading=root?.querySelector?.('.window-header .window-title')?.textContent?.trim() ?? '';
  const match=heading.match(/^(?:Liste de Sorts|Spell List)\s*:\s*(.+)$/iu);
  return match ? entries.find(e=>[e.document.name,e.localizations.fr.name,e.localizations.en.name].includes(match[1])) ?? null : null;
}
export function herutanoDisplayMap(entry, language) {
  const fr=language==='fr', map=new Map();
  const add=(a,b)=>{if(typeof a==='string' && typeof b==='string' && a.trim() && a!==b)map.set(a.trim(),b);};
  for(const s of entry.document.system.spells){
    const loc=s.localizations?.[fr?'fr':'en'];
    if(!loc)continue;
    for(const v of [s.name,s.localizations?.fr?.name,s.localizations?.en?.name,s.label])add(v,loc.name);
    for(const v of [s.description,s.localizations?.fr?.description,s.localizations?.en?.description,s.descriptionLabel])add(v,loc.description);
  }
  if(fr)for(const [a,b] of Object.entries(PARAMETERS))add(a,b);
  return map;
}
let catalogue;
export async function localizeHerutanoSheet(root, language, item) {
  if(!root?.querySelector || !root.ownerDocument?.createTreeWalker)return 0;
  if(item && (item.type!=='spell-list' || item.system?.profession!=='Herutano'))return 0;
  if(!item && !/^(?:Liste de Sorts|Spell List)\s*:/iu.test(root.querySelector('.window-header .window-title')?.textContent?.trim()??''))return 0;
  catalogue ??= loadModuleJson('data/merp-rmu/non-rmu-spell-lists.json',{readOnly:true})
    .then(d=>d.spellLists.filter(e=>e.key.startsWith('herutano-'))).catch(e=>{catalogue=null;throw e;});
  const entry=herutanoSheetSource(item,root,await catalogue);
  if(!entry)return 0;
  const map=herutanoDisplayMap(entry,language);
  const walker=root.ownerDocument.createTreeWalker(root,4);
  let changed=0;
  while(walker.nextNode()){
    const node=walker.currentNode, parent=node.parentElement;
    if(!parent || parent.closest('input,textarea,select,button,[contenteditable=true],prose-mirror,script,style'))continue;
    const raw=node.nodeValue??'', translated=map.get(raw.trim());
    if(translated===undefined || translated===raw.trim())continue;
    node.nodeValue=raw.replace(raw.trim(),()=>translated);changed++;
  }
  return changed;
}
