/** Creation display only. Resolve MERP identities by source ID, not the active
 * RMU i18n locale or a stale translated Compendium index caption. */
import { loadModuleJson } from './json-loader.js';
import { nativeRmuLabels } from './creation-skill-labels.js';
import { configuredContentLanguage } from './localization.js';
import { canonicalSpellProfessionNameForKey } from './spell-profession-identity.js';
import { compactDunedainTalentDescription } from './dunedain-racial-talents.js';
const TYPES = {race:'races',culture:'cultures',profession:'professions'};
const NATIVE = {race:'Race',culture:'Culture',profession:'Profession',talent:'Talents'};
const norm = value => String(value ?? '').normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().toLowerCase();
const nameOf = value => typeof value === 'string' ? value : typeof value?.Name === 'string' ? value.Name : null;
const racialNames = {
  'Nightvision':'Vision nocturne','Darkvision':'Vision dans les Ténèbres',
  'Acute Hearing':'Ouïe fine','Efficient Sleeper':'Sommeil efficace',
  'Disease Resistance':'Résistance aux maladies','Cold Resistance':'Résistance au froid',
  'Cold Resistant':'Résistance au froid','Tireless':'Infatigable',
  'Temperature Resistance':'Résistance aux températures','Increased Size':'Taille accrue',
  'Decreased Size':'Taille réduite','Natural Armor':'Armure naturelle','Resistant':'Résistant',
  'Stealthy':'Furtif','Sure-footed':'Pieds sûrs','Inept':'Inapte','Fast Healer':'Guérison rapide',
  'Tough':'Coriace','Sunlight Sensitivity':'Sensibilité au soleil','Water Aversion':'Aversion pour l’eau',
  'Temperature Immunity':'Immunité aux températures','Fearless':'Sans peur',
  'Sunlight Curse':'Malédiction du soleil','Cold Adaptation':'Adaptation au froid','Compact Build':'Corpulence compacte',
  'Dúnedain Longevity':'Longévité dúnadan','Western Endurance':'Endurance de l’Ouest'
};
const categories = {Attack:'Attaque',Attacks:'Attaques',Combat:'Combat','Combat/Attack/Defense':'Combat / Attaque / Défense',Defense:'Défense',Discipline:'Discipline',Magical:'Magique',Miscellaneous:'Divers','Miscellaneous/Other':'Divers / Autres',Movement:'Mouvement',Other:'Autres',Physical:'Physique',Racial:'Race',Senses:'Sens'};
function unique(map,key,value) {
  if (!key) return;
  if (!map.has(key)) map.set(key,value);
  else if (map.get(key)!==value) map.set(key,null);
}
function aliases(names) {
  const {source,fr,en}=names;
  return [source,fr,en,...(Array.isArray(names.legacy)?names.legacy:[]),fr&&en?`${fr} (${en})`:null,fr&&en?`${en} (${fr})`:null].filter(Boolean);
}
export function buildCreationIdentityIndex(identityData, manifest, talentData, fr={}, en={}, racialEnglish={}) {
  const keyMap=new Map(), uuidMap=new Map(), talentKeys=new Map(), native=new Map();
  for(const entry of identityData.entries??[]) {
    for(const key of entry.keys??[]) unique(keyMap,`${entry.type}:${key}`,entry);
  }
  for(const pack of manifest.packs??[]) {
    const type=Object.keys(TYPES).find(t=>pack.name===`merp-rmu-${TYPES[t]}`);
    if(!type)continue;
    for(const row of pack.sources??[]) {
      const entry=keyMap.get(`${type}:${row.key}`);
      if(entry)uuidMap.set(`merp-ui.${pack.name}.${row.id}`,entry);
    }
  }
  for(const entry of talentData.items??[]) talentKeys.set(entry.key,entry);
  for(const [type,section] of Object.entries(NATIVE)) {
    const map=new Map();
    for(const key of new Set([...Object.keys(fr[section]??{}),...Object.keys(en[section]??{}),...(type==='talent'?Object.keys(racialNames):[])])) {
      // For native identity tables ignore chrome and non-identity strings.
      const f= nameOf(fr[section]?.[key]) ?? (type==='talent'?racialNames[key]:null);
      const e= nameOf(en[section]?.[key]) ?? key;
      if(!f||!e)continue;
      const record={key,names:{source:key,fr:f,en:e},fr:fr[section]?.[key],en:en[section]?.[key]};
      for(const label of aliases(record.names))unique(map,norm(label),record);
    }
    native.set(type,map);
  }
  const byUuid=uuid=>uuidMap.get(String(uuid??'').replace(/^Compendium\./,'').replace(/\.Item\./,'.'))??null;
  function byItem(item) {
    const f=item?.flags?.['merp-ui']??{};
    const origin=item?._stats?.compendiumSource??item?.flags?.rmu?.origin?.uuid??item?.flags?.core?.sourceId;
    const found=byUuid(origin)??[f.compendiumSourceKey,f.canonicalKey,f.key].map(k=>keyMap.get(`${item?.type}:${k}`)).find(Boolean);
    if(!found||found.type!==item.type)return null;
    // Do not replace user-customised identity names.
    const canonical = found.type==='profession' ? (found.keys??[]).map(canonicalSpellProfessionNameForKey).filter(Boolean) : [];
    return [...aliases(found.names),...canonical].some(n=>norm(n)===norm(item.name))?found:null;
  }
  function talentEntry(item) {
    const flags=item?.flags?.['merp-ui']??{};
    const entry=talentKeys.get(flags.compendiumSourceKey??flags.key);
    if(!entry)return null;
    const names={source:entry.document?.name,fr:entry.localizations?.fr?.name,en:entry.localizations?.en?.name};
    return aliases(names).some(n=>norm(n)===norm(item.name))?entry:null;
  }
  const racialFrench=new Map(Object.entries(racialEnglish).map(([fr,en])=>[en,fr]));
  return {byUuid,byItem,talentEntry,racialEnglish,racialFrench,native:(type,name)=>native.get(type)?.get(norm(name))??null};
}
let pending;
export function loadCreationIdentityIndex() {
  if(!pending)pending=Promise.all([
    loadModuleJson('data/merp-rmu/identity-localizations.json',{readOnly:true}),
    loadModuleJson('source/compendiums/content-sync-manifest.json',{readOnly:true}),
    loadModuleJson('data/merp-rmu/talents-flaws-v2.json',{readOnly:true}),
    nativeRmuLabels('fr').catch(()=>({})),nativeRmuLabels('en').catch(()=>({})),
    loadModuleJson('data/merp-rmu/racial-talent-descriptions-en.json',{readOnly:true})
  ]).then(args=>buildCreationIdentityIndex(...args)).catch(error=>{pending=null;throw error;});
  return pending;
}
function directText(element,name) {
  if(!element||!name)return;
  const nodes=[...element.childNodes].filter(n=>n.nodeType===3&&n.nodeValue.trim());
  if(nodes.length!==1)return; // preserve links and unexpected markup
  const old=nodes[0].nodeValue;
  const next=`${old.match(/^\s*/)?.[0]??''}${name}${old.match(/\s*$/)?.[0]??''}`;
  if(old!==next)nodes[0].nodeValue=next;
}
export async function localizeIdentityPicker(root,type,locale=configuredContentLanguage()) {
  const index=await loadCreationIdentityIndex();
  if(!root?.isConnected||configuredContentLanguage()!==locale)return;
  for(const row of root.querySelectorAll('.rmu-spec-skill-item[data-uuid]')) {
    const label=row.querySelector('.rmu-spec-skill-label');
    if(!label)continue;
    const entry=index.byUuid(row.dataset.uuid);
    const native= !entry&&/^Compendium\.rmu(?:\.|-)/.test(row.dataset.uuid??'')?index.native(type,label.textContent):null;
    directText(label,(entry??native)?.names?.[locale]);
  }
  const title=root.querySelector('.rmu-spec-detail-title h3');
  const uuid=title?.querySelector('[data-uuid]')?.dataset.uuid;
  const entry=index.byUuid(uuid);
  const native=!entry&&/^Compendium\.rmu(?:\.|-)/.test(uuid??'')?index.native(type,[...(title?.childNodes??[])].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('')):null;
  directText(title,(entry??native)?.names?.[locale]);
}
function itemById(actor,id) {return actor.items?.get?.(id)??[...(actor.items??[])].find(item=>(item.id??item._id)===id);}
function isRacial(item) {return item.flags?.rmu?.race===true||item.system?.category==='Racial'||Boolean(item.flags?.['merp-ui']?.racialTalentKey);}
function raceTalentDescription(actor,item,index) {
  if(!isRacial(item))return null;
  const race=[...(actor.items??[])].find(i=>i.type==='race'&&index.byItem(i));
  const native=index.native('talent',item.name);
  const names=[item.name,item.system?.name,native?.key,native?.names?.fr,native?.names?.en].filter(Boolean).map(norm);
  const match=(race?.system?.talents??[]).find(t=>names.includes(norm(t.name)));
  return typeof match?.description==='string'&&match.description.trim()?match.description:null;
}
// The racial size grants deliberately keep native English mechanical names.
// Translate the authored display text only, never the stored Item or size key.
function localizeRacialDescription(authored,index,locale,nativeKey) {
  if(typeof authored!=='string'||!authored.trim())return null;
  let text=locale==='en'?(index.racialEnglish[authored]??(index.racialFrench.has(authored)?authored:null)):(index.racialFrench.get(authored)??authored);
  if(locale==='fr'&&text&&['Increased Size','Decreased Size'].includes(nativeKey)) {
    text=text.replace(/\bIncreased Size\b/g,'Taille accrue').replace(/\bDecreased Size\b/g,'Taille réduite')
      .replace(/\bMedium\b/g,'Moyen').replace(/\bBig\b/g,'Grand').replace(/\bLarge\b/g,'Très Grand').replace(/\bSmall\b/g,'Petit')
      .replace(/de taille (Très Grand|Grand|Moyen|Petit)\b/g,'de catégorie de taille « $1 »');
  }
  return text;
}
function localizeTalentBonus(cell,locale) {
  const bonus=cell?.querySelector(':scope > div > p:last-child > b');
  if(!bonus)return;
  // Only exact RMU unit labels; retain the signed numerical bonus and markup.
  const pairs=[['Size for Hit Points, Defensive Size (criticals are more dangerous)','Taille pour les points de vie, taille défensive (critiques plus dangereux)'],['Size','Taille'],['No Penalty','Aucune pénalité']];
  for(const node of bonus.childNodes) {
    if(node.nodeType!==3)continue;
    const old=node.nodeValue;
    for(const [en,fr] of pairs) {
      const match=old.match(/^(\s*(?:[+−-]?\d+\s+)?)(.*?)(\s*)$/s);
      if(!match||![en,fr].includes(match[2]))continue;
      const next=match[1]+(locale==='fr'?fr:en)+match[3];
      if(next!==old)node.nodeValue=next;
      break;
    }
  }
}
function paintDescription(cell,html) {
  if(!cell||!html)return;
  const wrapper=cell.querySelector(':scope > div');
  if(!wrapper)return;
  // RMU 1.4.103 appends a separate last P containing the actual tier bonus.
  // Leave it and any controls intact, replace only the editorial prefix.
  const bonus=wrapper.lastElementChild;
  if(!bonus?.matches('p'))return;
  const old=[...wrapper.childNodes].slice(0,[...wrapper.childNodes].indexOf(bonus));
  const template=wrapper.ownerDocument.createElement('template');template.innerHTML=html;
  const fragment=template.content;
  const current=wrapper.ownerDocument.createElement('div');for(const n of old)current.append(n.cloneNode(true));
  if(current.innerHTML.trim()===template.innerHTML.trim())return;
  for(const n of old)n.remove();bonus.before(fragment);
}
export async function localizeCreationIdentitiesAndTalents(app,root,locale=configuredContentLanguage()) {
  const actor=app?.actor??app?.document??app?._actor??app?.object;
  if((actor?.documentName??actor?.constructor?.documentName)!=='Actor'||String(actor.type).toLowerCase()!=='character')return;
  const index=await loadCreationIdentityIndex();
  if(!root?.isConnected||configuredContentLanguage()!==locale)return;
  const all=[...(actor.items??[])];
  for(const type of Object.keys(TYPES)) {
    const item=all.find(i=>i.type===type);if(!item)continue;
    const f=item.flags?.['merp-ui']??{};
    const entry=index.byItem(item)??(!f.compendiumPack&&!f.key?index.native(type,item.name):null);
    const label=root.querySelector(`.rmu-header-name-label[data-action="pick-${type}"], .rmu-header-name-label[data-action="change-${type}"]`);
    directText(label,entry?.names?.[locale]);
  }
  for(const cell of root.querySelectorAll('[data-rmu-talent-category]')) {
    const key=cell.dataset.rmuTalentCategory;
    if(Object.hasOwn(categories,key))directText(cell,locale==='fr'?categories[key]:key);
  }
  for(const table of root.querySelectorAll('.rmu-character-creation-main table')) {
    if(!table.querySelector('[data-rmu-talent-category]'))continue;
    const heading=table.querySelector('thead tr')?.cells?.[2];
    if(['Tier','Rang'].includes(heading?.textContent.trim()))directText(heading,locale==='fr'?'Rang':'Tier');
  }
  for(const row of root.querySelectorAll('.rmu-character-creation-main tr[data-item-id]')) {
    const item=itemById(actor,row.dataset.itemId);
    if(item?.type!=='talent'||row.cells?.length!==5)continue;
    const managed=index.talentEntry(item);
    const native=index.native('talent',item.name)??index.native('talent',item.system?.name);
    const localized=managed?.localizations?.[locale];
    const name=localized?.name??native?.names?.[locale];
    directText(row.cells[1],name);
    let description;
    if(managed?.key?.startsWith('dunedain-')&&isRacial(item))description=compactDunedainTalentDescription(managed,locale);
    // Use the MERP-authored race description rather than inventing a generic
    // rule or reintroducing the long Compendium articles for racial grants.
    else if(isRacial(item)) {
      const authored=raceTalentDescription(actor,item,index);
      if(authored) description=localizeRacialDescription(authored,index,locale,native?.key??item.name);
      // Never substitute generic RMU rules for an authored racial override.
      else if(!item.system?.description || [native?.fr?.Description,native?.en?.Description].includes(item.system.description)) description=native?.[locale]?.Description;
      else description=localizeRacialDescription(item.system.description,index,locale,native?.key??item.name);
    } else if(localized?.system?.description) description=localized.system.description;
    else if(!item.system?.description || [native?.fr?.Description,native?.en?.Description].includes(item.system.description)) description=native?.[locale]?.Description;
    if(typeof description==='string'&&description.trim())paintDescription(row.cells[3],description);
    localizeTalentBonus(row.cells[3],locale);
  }
}
