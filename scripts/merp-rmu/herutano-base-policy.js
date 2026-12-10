/** Herutano selection policy. No changes to RMU Items, actor ranks or spell-list ownership. */
import { actorProfessionTechnicalName, limitedBaseSpellListsOnActor } from './creation-rules.js';
const PACK = 'Compendium.merp-ui.merp-rmu-spell-lists.Item.';
const MODULE = 'merp-ui';
const PENDING = 'herutano-meditative-healing';
const uuidOf = e => e?._spellListUuid ?? e?.system?.spellListUuid ?? e?.system?._spellListUuid ?? e?.spellListUuid ?? e?.uuid;
const norm = v => String(v ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const flagsOf = item => item?.flags?.[MODULE] ?? {};
const itemKey = item => flagsOf(item).compendiumSourceKey ?? flagsOf(item).key;
const world = uuid => String(uuid??'').startsWith('Item.') ? globalThis.game?.items?.get?.(uuid.slice(5)) : null;
const keyOf = (entry, policy, {nameFallback=false}={}) => {
  const uuid = uuidOf(entry);
  const key = itemKey(entry) ?? itemKey(world(uuid));
  if (key === PENDING || policy.candidates.some(c=>c.key===key)) return key;
  const candidate = policy.candidates.find(c=>uuid===PACK+c.id);
  if(candidate) return candidate.key;
  if (!nameFallback) return null;
  const name=norm(entry?.system?.specialization ?? entry?.specialization ?? entry?.name);
  return policy.candidates.find(c=>c.names.some(n=>norm(n)===name))?.key ?? null;
};
const isBase = s => ['Base','Base Spell List'].includes(s?.name);
const isRestricted = s => ['Restricted','Restricted Spell List'].includes(s?.name);
export function isHerutano(actor) {return actorProfessionTechnicalName(actor)==='Herutano';}
export function isRazakZinul(actor) {return actorProfessionTechnicalName(actor)==='Razak-zinul';}
export function usesArtisanBasePolicy(actor) {return isHerutano(actor)||isRazakZinul(actor);}
export function artisanPolicyPath(actor) {return isRazakZinul(actor)?'data/merp-rmu/razak-zinul-base-policy.json':'data/merp-rmu/herutano-base-policy.json';}
const profileFor=p=>p.profession==='Razak-zinul'?{profession:'Razak-zinul',realm:'Channeling',alternate:'Cleric',prefix:'razak-zinul-',count:9,pending:null}:{profession:'Herutano',realm:'Mentalism',alternate:'Mentalist',prefix:'herutano-',count:8,pending:PENDING};
function validate(p) {
  const profile=profileFor(p??{});
  if(p?.schemaVersion!==1||p.limit!==6||p.pending!==profile.pending||p.candidates?.length!==profile.count||new Set(p.candidates.map(c=>c.id)).size!==profile.count||new Set(p.candidates.map(c=>c.key)).size!==profile.count||p.candidates.some(c=>!c.key.startsWith(profile.prefix)||c.key===PENDING||! /^[A-Za-z0-9]{16}$/.test(c.id)||!c.names?.length)) throw Error('Invalid artisan base policy');
}
function baseHobbies(actor) {
  return [...(actor?.items??[])].filter(i=>i.type==='culture'&&flagsOf(i).whitfordHobbyApplied!==true).flatMap(i=>flagsOf(i).whitfordHobbyElections??[]).filter(r=>r.skillCategory==='Spellcasting'&&isBase({name:r.skillName})&&Number(r.ranks)>0);
}
const hobbyActors=new WeakSet();
export async function withHerutanoHobbySelection(actor,callback) {
  if(!usesArtisanBasePolicy(actor))return callback();
  hobbyActors.add(actor);try{return await callback();}finally{hobbyActors.delete(actor);}
}
function identity(i,p){return keyOf(i,p,{nameFallback:true})??uuidOf(i)??norm(i?.system?.specialization??i?.specialization??i?.name);}
export function herutanoHeld(actor,p,{excludeId=null}={}) {
  const actual=limitedBaseSpellListsOnActor(actor,{excludeId});
  const pending=baseHobbies(actor);
  const baseKeys=new Set([...actual,...pending].map(i=>identity(i,p)).filter(Boolean));
  const restricted=[...(actor?.items??[])].filter(i=>i.id!==excludeId&&i.type==='skill'&&(i.name==='Restricted Spell List'||i.system?.name==='Restricted')).map(i=>identity(i,p));
  return {baseKeys,restricted:new Set(restricted),pendingKeys:new Set(pending.map(i=>identity(i,p))),actualKeys:new Set(actual.map(i=>identity(i,p)))};
}
export function canAddHerutanoHobby(actor,rows,row,p) {
  if(!usesArtisanBasePolicy(actor)||row.skillCategory!=='Spellcasting'||!isBase({name:row.skillName}))return true;
  validate(p);
  if(actorProfessionTechnicalName(actor)!==profileFor(p).profession)return false;
  const keys=new Set([...limitedBaseSpellListsOnActor(actor),...rows.filter(r=>r.skillCategory==='Spellcasting'&&isBase({name:r.skillName})&&Number(r.ranks)>0)].map(i=>identity(i,p)));
  const incoming=keyOf(row,p);
  return !!incoming&&incoming!==PENDING&&(keys.has(incoming)||keys.size<p.limit);
}
/** Drop the retired surrogate from new selections for every profession. Retain the
 * exact existing reference while editing an old skill, never delete world Items. */
export function filterRetiredHerutanoHealing(groups,actor,{excludeId=null}={}) {
  const edit=[...(actor?.items??[])].find(i=>i.id===excludeId);
  const oldUuid=uuidOf(edit);
  return groups.map(g=>({...g,spellLists:(g.spellLists??[]).filter(e=>{
    const uuid=uuidOf(e);const key=itemKey(e)??itemKey(world(uuid));
    return key!==PENDING || (!!oldUuid&&uuid===oldUuid);
  })}));
}
/** For the Restricted selector, ask RMU for eligibility as another Mentalism
 * profession, and use only the Herutano group. Do not invent selector records. */
export async function applyHerutanoBasePolicy(groups,actor,skill,p,{excludeId=null,lookup=null}={}) {
  if(!Array.isArray(groups)||skill?.category!=='Spellcasting')return groups;
  groups=filterRetiredHerutanoHealing(groups,actor,{excludeId});
  if(!usesArtisanBasePolicy(actor)||(!isBase(skill)&&!isRestricted(skill)))return groups;
  validate(p);
  const config=profileFor(p);
  if(actorProfessionTechnicalName(actor)!==config.profession)throw Error("Artisan policy profession mismatch");
  const {baseKeys,restricted,pendingKeys,actualKeys}=herutanoHeld(actor,p,{excludeId});
  const editing=[...(actor?.items??[])].find(i=>i.id===excludeId);
  const editKey=identity(editing,p); const editUuid=uuidOf(editing);
  const atLimit=baseKeys.size>=p.limit;
  const hobby=hobbyActors.has(actor);
  const validEntry=e=>{const key=keyOf(e,p); return key===PENDING?!!editUuid&&uuidOf(e)===editUuid:p.candidates.some(c=>c.key===key);};
  const canonicalize=(entries)=>{
    const byKey=new Map();for(const e of entries){if(!validEntry(e))continue;const key=keyOf(e,p);const prior=byKey.get(key);if(!prior||uuidOf(e)===editUuid||(uuidOf(prior)!==editUuid&&String(uuidOf(e)).startsWith(PACK)))byKey.set(key,e);}
    return [...byKey.values()];
  };
  const own=g=>g.profession===config.profession&&g.realms===config.realm;
  if(isBase(skill)){
    const originals=groups.filter(own);const selected=canonicalize(originals.flatMap(g=>g.spellLists??[])).filter(e=>{
      const key=keyOf(e,p);
      if(editUuid&&uuidOf(e)===editUuid)return true;
      if(restricted.has(key)||actualKeys.has(key))return false;
      if(hobby&&pendingKeys.has(key))return true;
      return !atLimit&&!baseKeys.has(key);
    });
    return originals.length&&selected.length?[{...originals[0],spellLists:selected}]:[];
  }
  let other=groups.filter(g=>!own(g));
  let eligible=groups.filter(own);
  if(atLimit&&lookup&&actor.system?._profession){
    const profile=actor.system._profession;
    const virtual={...(profile.toObject?.()??profile),name:config.alternate,profession:config.alternate,realms:config.realm};
    try {
      const extra=await lookup(virtual);
      eligible=[...eligible,...(extra??[]).filter(own)];
    } catch (error) { console.warn("merp-ui | Artisan Restricted eligibility unavailable",error); }
  }
  if(!eligible.length)return other;
  const selected=canonicalize(eligible.flatMap(g=>g.spellLists??[])).filter(e=>{
    const key=keyOf(e,p);return (editKey&&key===editKey&&uuidOf(e)===editUuid)|| (atLimit&&!baseKeys.has(key)&&!restricted.has(key)&&key!==PENDING);
  });
  if(selected.length)other.push({...eligible[0],spellLists:selected});
  return other;
}
