/** Cultural professional-list elections. Original RMU and MERP spell Items
 * remain untouched. Only selector records and the character's election flag
 * are changed. Bates v2.5 pp.145,151; no new compendium documents. */
import { canonicalEmbeddedSpellProfessionName } from './spell-profession-identity.js';
import { actorMerpCultureKey } from './profession-compatibility.js';
import { loadModuleJson } from './json-loader.js';
import { configuredContentLanguage } from './localization.js';
const MODULE='merp-ui', FLAG='culturalSpellVariant';
const CONFIG='data/merp-rmu/cultural-spell-variants.json';
const PACK='rmu-spell-law.spell-lists';
const NATIVE=`Compendium.${PACK}.Item.`;
const flags=i=>i?.flags?.[MODULE]??{};
const uuidOf=e=>e?._spellListUuid??e?.system?.spellListUuid??e?.system?._spellListUuid??e?.spellListUuid??e?.uuid;
const norm=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const base=s=>['Base','Base Spell List'].includes(s?.name);
const closed=s=>['Closed','Closed Spell List'].includes(s?.name);
const restricted=s=>['Restricted','Restricted Spell List'].includes(s?.name);
const open=s=>['Open','Open Spell List'].includes(s?.name);
const skillKind=i=>i?.system?.name??i?.skillName??i?.name;
const isBaseItem=i=>i?.type==='skill'&&(base({name:i.name})||base({name:skillKind(i)}));
const worldItem=uuid=>String(uuid??'').startsWith('Item.')?globalThis.game?.items?.get?.(uuid.slice(5)):null;
const originalUuid=i=>i?._stats?.compendiumSource??i?.flags?.core?.sourceId??flags(i).source?.reference;
export function culturalVariantProfile(actor){
  const p=canonicalEmbeddedSpellProfessionName([...(actor?.items??[])].find(i=>i.type==='profession'));
  const culture=actorMerpCultureKey(actor);
  if(p==='Drughân'&&culture==='culture-drughu')return {key:'drughan',profession:p,culture,mode:'exchange'};
  if(p==='Animist'&&culture==='culture-human-woodmen')return {key:'wita',profession:p,culture,mode:'exchange'};
  if(p==='Animist'&&culture==='culture-honnin')return {key:'num-raghke',profession:p,culture,mode:'closed'};
  return null; // Honnin Priest (Ônu) is intentionally distinct.
}
function configCandidates(profile,config){
  if(config?.schemaVersion!==1||config.druid?.length!==5||config.ranger?.length!==6||!config.ownCustom?.animist||!config.ownCustom?.drughan)throw Error('Invalid cultural spell catalogue');
  const own=[...config.druid,config.ownCustom[profile.key==='drughan'?'drughan':'animist']].map(c=>({...c,kind:'own'}));
  const ranger=config.ranger.map(c=>({...c,kind:'ranger'}));
  const cleric=(profile.key==='wita'?config.cleric:[]).map(c=>({...c,kind:'cleric'}));
  return [...own,...ranger,...cleric];
}
/** Resolve only unambiguous exact native owner, type and realm; never guess IDs. */
export function resolveCulturalCandidates(profile,config,index){
  return configCandidates(profile,config).map(c=>{
    const hits=[...index].filter(e=>e.type==='spell-list'&&e.name===c.name&&e.system?.profession===c.owner&&e.system?.realms==='Channeling'&&e.system?.listType==='Base'&&(!c.uuid||c.uuid===NATIVE+e._id));
    const uuid=c.uuid?.startsWith('Compendium.merp-ui.')?c.uuid:hits.length===1&&hits[0]._id?NATIVE+hits[0]._id:null;
    return {...c,uuid};
  });
}
function candidateOf(entry,candidates,{allowName=false}={}){
  const uuid=uuidOf(entry);const item=worldItem(uuid);const f=flags(item??entry);
  const ref=originalUuid(item??entry);
  const key=f.compendiumSourceKey??f.key??f.canonicalKey;
  const matches=candidates.filter(c=>(c.uuid&&(uuid===c.uuid||ref===c.uuid))||key&&c.aliases.includes(key));
  if(matches.length===1)return matches[0];
  if(!allowName||uuid)return null;
  const label=norm(entry?.system?.specialization??entry?.specialization??entry?.name);
  const names=candidates.filter(c=>[c.name,c.fr].some(n=>norm(n)===label));
  return names.length===1?names[0]:null;
}
function election(actor,profile){const v=flags(actor)[FLAG];return v?.profile===profile?.key&&v?.culture===profile?.culture&&Array.isArray(v?.chosen)?v:null;}
export function validCulturalElection(profile,candidates,keys){
  if(!Array.isArray(keys)||keys.length!==6||new Set(keys).size!==6)return false;
  const chosen=keys.map(k=>candidates.find(c=>c.key===k));
  if(chosen.some(c=>!c?.uuid))return false;
  const count=kind=>chosen.filter(c=>c.kind===kind).length;
  if(profile.key==='drughan')return count('ranger')<=2&&count('cleric')===0;
  if(profile.key==='wita')return (count('ranger')===0&&count('cleric')===0)||(count('ranger')===1&&count('cleric')===1);
  return false;
}
function pendingRows(actor){return [...(actor?.items??[])].filter(i=>i.type==='culture'&&flags(i).whitfordHobbyApplied!==true).flatMap(i=>flags(i).whitfordHobbyElections??[]).filter(r=>r.skillCategory==='Spellcasting'&&Number(r.ranks)>0);}
function heldEntries(actor){return [...(actor?.items??[])].filter(i=>i.type==='skill'&&['Base','Base Spell List','Restricted','Restricted Spell List','Closed','Closed Spell List','Open','Open Spell List'].some(n=>n===skillKind(i)||n===i.name)).concat(pendingRows(actor));}
function isHeldBase(i){return isBaseItem(i)||base({name:i.skillName});}
export function preservesHeldLists(actor,candidates,keys){
  return heldEntries(actor).every(i=>{const c=candidateOf(i,candidates,{allowName:true});return isHeldBase(i)?!!c&&keys.includes(c.key):!c||!keys.includes(c.key);});
}
async function getCandidates(profile){
  const [config,pack]=[await loadModuleJson(CONFIG,{readOnly:true}),globalThis.game?.packs?.get?.(PACK)];
  if(!pack||!game.modules?.get?.('rmu-spell-law')?.active)throw Error('RMU Spell Law unavailable');
  const index=await pack.getIndex({fields:['name','type','system.profession','system.realms','system.listType']});
  return {config,candidates:resolveCulturalCandidates(profile,config,index)};
}
const lang=()=>configuredContentLanguage();
const words=()=>lang()==='fr'?{title:'Listes professionnelles — tradition culturelle',default:'Choisir la tradition magique',change:'Modifier les six listes professionnelles',intro:'Choisissez six listes. Les listes déjà apprises ou choisies en loisirs ne peuvent pas être remplacées.',drughan:'Jusqu’à deux listes du Rôdeur peuvent remplacer des listes du Drughân.',wita:'Conservez les six listes de l’Animiste ou échangez-en deux : une du Clerc et une du Rôdeur. Les sorts de la Wita sont chantés ou psalmodiés.',own:'Listes habituelles',ranger:'Rôdeur',cleric:'Clerc',save:'Valider',cancel:'Annuler',invalid:'Choix invalide : vérifiez les six listes et les échanges autorisés.',held:'Une liste déjà apprise ou sélectionnée en loisirs ne peut pas changer de catégorie.',error:'Les références de listes ne sont pas disponibles.',num:'Nûm-raghke : Invocations et Déguisements de la Nature sont des listes fermées ; Défense contre les Sorts est inaccessible.'}:{title:'Professional lists — cultural tradition',default:'Choose magical tradition',change:'Edit the six professional lists',intro:'Choose six lists. Lists already learned or selected as Hobby skills cannot be replaced.',drughan:'Up to two Ranger lists may replace Drughân lists.',wita:'Keep all six Animist lists or exchange two for one Cleric and one Ranger list. Wita spells are sung or chanted.',own:'Standard lists',ranger:'Ranger',cleric:'Cleric',save:'Save',cancel:'Cancel',invalid:'Invalid selection: check the six lists and permitted exchanges.',held:'A learned or Hobby list cannot change category.',error:'Spell-list references are unavailable.',num:'Nûm-raghke: Nature’s Summons and Nature’s Guises are Closed lists; Spell Defense is unavailable.'};
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
async function chooseTradition(sheet,profile){
  const actor=sheet.document,w=words();const {candidates}=await getCandidates(profile);
  const prior=election(actor,profile);
  const keys=prior?.chosen.map(c=>c.key)??candidates.filter(c=>c.kind==='own').map(c=>c.key);
  if(candidates.filter(c=>c.kind==='own'&&c.uuid).length!==6){ui.notifications.warn(w.error);return;}
  const content=`<p>${esc(w.intro)}</p><p>${esc(w[profile.key])}</p>${['own','ranger','cleric'].map(kind=>{const cs=candidates.filter(c=>c.kind===kind);return cs.length?`<fieldset><legend>${esc(w[kind])}</legend>${cs.map(c=>`<label style="display:block"><input type="checkbox" data-merp-cultural-list="${esc(c.key)}" ${keys.includes(c.key)?'checked':''} ${!c.uuid?'disabled':''}> ${esc(lang()==='fr'?c.fr:c.name)}</label>`).join('')}</fieldset>`:'';}).join('')}`;
  const selected=await foundry.applications.api.DialogV2.wait({window:{title:w.title},content,buttons:[{action:'save',label:w.save,default:true,callback:(_e,_b,app)=>[...app.element.querySelectorAll('[data-merp-cultural-list]:checked')].map(e=>e.dataset.merpCulturalList)},{action:'cancel',label:w.cancel,callback:()=>null}],rejectClose:false});
  if(!selected)return;
  if(Number(actor.system?.view)!==0||culturalVariantProfile(actor)?.key!==profile.key)return;
  if(!validCulturalElection(profile,candidates,selected)){ui.notifications.warn(w.invalid);return;}
  if(!preservesHeldLists(actor,candidates,selected)){ui.notifications.warn(w.held);return;}
  await actor.setFlag(MODULE,FLAG,{profile:profile.key,culture:profile.culture,chosen:candidates.filter(c=>selected.includes(c.key)).map(({key,uuid,aliases})=>({key,uuid,aliases}))});
  // The actor flag update triggers the normal sheet re-render.
}
/** Insert a small optional election control in the existing creation panel. */
export function renderCulturalSpellVariant(sheet){
  const actor=sheet.document,root=sheet.element;
  if(!root?.querySelector)return;
  root.querySelectorAll('.merp-cultural-spell-variant').forEach(e=>e.remove());
  const profile=culturalVariantProfile(actor);if(!profile||Number(actor.system?.view)!==0)return;
  const table=root.querySelector('.rmu-culture-skill-elections-table');if(!table)return;
  const w=words(),slot=document.createElement('section');slot.className='merp-cultural-spell-variant';
  if(profile.mode==='closed'){slot.textContent=w.num;table.insertAdjacentElement('beforebegin',slot);return;}
  const button=document.createElement('button');button.type='button';button.textContent=election(actor,profile)?w.change:w.default;
  const explanation=document.createElement('p');explanation.textContent=w[profile.key];slot.append(explanation,button);table.insertAdjacentElement('beforebegin',slot);
  button.addEventListener('click',()=>{button.disabled=true;chooseTradition(sheet,profile).catch(error=>{console.warn('merp-ui | cultural election unavailable',error);ui.notifications.warn(w.error);}).finally(()=>{if(button.isConnected)button.disabled=false;});});
}
function withEntries(groups,filter){return groups.map(g=>({...g,spellLists:(g.spellLists??[]).filter(filter)})).filter(g=>g.spellLists.length);}
function virtualProfile(actor,owner){const p=actor.system?._profession;return p?{...(p.toObject?.()??p),name:owner,profession:owner,realms:'Channeling'}:null;}
async function query(actor,lookup,owner,skill){const p=virtualProfile(actor,owner);if(!lookup||!p)return [];return await lookup(p,skill)??[];}
function addEntries(groups,source,candidates,keys,profile,editingUuid,{groupName=null}={}){
  const chosen=new Map();let template=null;
  for(const g of source){if(g.realms!=='Channeling')continue;for(const e of g.spellLists??[]){const c=candidateOf(e,candidates);if(!c||!keys.has(c.key))continue;const old=chosen.get(c.key);if(!old||uuidOf(e)===editingUuid||(uuidOf(old)!==editingUuid&&uuidOf(e)===c.uuid))chosen.set(c.key,e);template??=g;}}
  if(!chosen.size)return groups;
  const result=groups.map(g=>({...g,spellLists:[...(g.spellLists??[])]}));
  let dest=result.find(g=>g.profession===profile.profession&&g.realms==='Channeling'&&(!groupName||g.groupName===groupName));
  if(!dest){dest={...template,profession:profile.profession,realms:'Channeling',groupName:groupName??`Channeling ${profile.profession}`,spellLists:[]};result.push(dest);}
  for(const [key,e] of chosen)if(!dest.spellLists.some(x=>candidateOf(x,candidates)?.key===key))dest.spellLists.push({...e});
  return result;
}
/** Runtime policy takes real RMU selector rows only; original item UUID stays intact. */
export async function filterCulturalSpellChoices(groups,actor,skill,profile,config,candidates,{lookup=null,excludeId=null}={}){
  if(!Array.isArray(groups)||skill?.category!=='Spellcasting'||!profile)return groups;
  const editUuid=uuidOf([...(actor?.items??[])].find(i=>i.id===excludeId));
  const editing=e=>!!editUuid&&uuidOf(e)===editUuid;
  if(profile.mode==='closed'){
    const keys=new Set(config.numRaghkeClosed);
    if(open(skill))return groups.map(g=>({...g,spellLists:(g.spellLists??[]).filter(e=>editing(e)||g.realms!=='Channeling'||![config.numRaghkeForbidden.name,config.numRaghkeForbidden.fr].some(n=>norm(n)===norm(e.name??e.system?.name??worldItem(uuidOf(e))?.name)))})).filter(g=>g.spellLists.length);
    if(restricted(skill))return withEntries(groups,e=>editing(e)||!keys.has(candidateOf(e,candidates)?.key));
    if(!closed(skill))return groups;
    const held=new Set(heldEntries(actor).filter(i=>i.id!==excludeId).map(i=>candidateOf(i,candidates)?.key));
    const available=new Set([...keys].filter(k=>!held.has(k)));
    // Query the engine's existing Restricted eligibility for these Ranger
    // Base documents; only their MERP acquisition skill is Closed.
    const extra=await query(actor,lookup,profile.profession,{...skill,name:skill.name==='Closed'?'Restricted':'Restricted Spell List'});
    const existing=new Set(groups.flatMap(g=>(g.spellLists??[]).map(e=>candidateOf(e,candidates)?.key)));
    for(const key of existing)available.delete(key);
    return addEntries(groups,extra,candidates,available,profile,editUuid,{groupName:lang()==='fr'?'Théurgie — Nûm-raghke':'Channeling — Nûm-raghke'});
  }
  const saved=election(actor,profile);
  if(!saved)return groups;
  if(!validCulturalElection(profile,candidates,saved.chosen.map(c=>c.key))||saved.chosen.some(c=>candidates.find(x=>x.key===c.key)?.uuid!==c.uuid))throw Error('Cultural election references changed or unavailable');
  const selected=new Set(saved.chosen.map(c=>c.key));
  const held=heldEntries(actor).filter(i=>i.id!==excludeId);
  const alreadyNonBase=new Set(held.filter(i=>!isHeldBase(i)).map(i=>candidateOf(i,candidates)?.key));
  const actualBase=new Set(held.filter(isBaseItem).filter(i=>i.type==='skill').map(i=>candidateOf(i,candidates)?.key));
  if(base(skill)){
    const choices=new Set([...selected].filter(k=>!alreadyNonBase.has(k)&&!actualBase.has(k)));
    const extra=[];
    for(const owner of new Set(candidates.filter(c=>choices.has(c.key)&&c.kind!=='own').map(c=>c.owner)))extra.push(...await query(actor,lookup,owner,skill));
    // Keep an edit row even for legacy acquisitions. All new Base choices
    // must correspond to the six elected references, regardless of locale.
    const source=[...groups,...extra];
    const kept=withEntries(groups,e=>editing(e)&&!choices.has(candidateOf(e,candidates)?.key));
    return addEntries(kept,source,candidates,choices,profile,editUuid);
  }
  if(restricted(skill)){
    let result=withEntries(groups,e=>editing(e)||!selected.has(candidateOf(e,candidates)?.key));
    const omitted=new Set(candidates.filter(c=>c.kind==='own'&&!selected.has(c.key)&&!held.some(i=>candidateOf(i,candidates)?.key===c.key)).map(c=>c.key));
    for(const g of result)for(const e of g.spellLists??[])omitted.delete(candidateOf(e,candidates)?.key);
    if(omitted.size){const extra=await query(actor,lookup,'Cleric',skill);result=addEntries(result,extra,candidates,omitted,profile,editUuid);}
    return result;
  }
  return groups;
}
export async function applyCulturalSpellVariant(groups,actor,skill,context){
  const profile=culturalVariantProfile(actor);
  if(!profile||skill?.category!=='Spellcasting'||(profile.mode==='exchange'&&!election(actor,profile)))return groups;
  if(profile.mode==='exchange'&&!base(skill)&&!restricted(skill))return groups;
  if(profile.mode==='closed'&&!closed(skill)&&!restricted(skill)&&!open(skill))return groups;
  const {config,candidates}=profile.mode==='closed'&&open(skill)?{config:await loadModuleJson(CONFIG,{readOnly:true}),candidates:[]}:await getCandidates(profile);
  return filterCulturalSpellChoices(groups,actor,skill,profile,config,candidates,context);
}
/** Second guard for a newly persisted election; direct additions and Hobby
 * ranks must respect the same UUIDs even if the selector was bypassed. */
export function culturalBaseAdditionAllowed(actor,entry){
  const profile=culturalVariantProfile(actor),saved=election(actor,profile);
  if(!saved||!base({name:entry?.skillName??skillKind(entry)})&&!isBaseItem(entry))return true;
  return !!candidateOf(entry,saved.chosen);
}
