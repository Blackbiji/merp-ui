import { resolveSpecies, speciesTiers, speciesTier } from './species-core.js';
import { performSpeciesCheck, countedKnowledge } from './species-native.js';
import { loreIndex, fieldLabels } from './bestiary-index.js';
import { resolveBestiary } from './bestiary-core.js';
import { speciesSubject, prepareSpeciesOffer, attachSpeciesButton, specialtyFor, offerInstructions } from './species-offer.js';
import { configuredContentLanguage } from './localization.js';
import { loadModuleJson } from './json-loader.js';
import { resolveLoreNarrative, needsWargRacialTranslation } from './creature-lore-localizations.js';
const tr = (fr, en) => configuredContentLanguage() === 'fr' ? fr : en;
import { installCreatureActorLocalisation } from './creature-localization.js';
installCreatureActorLocalisation();
/**
 * MERP-UI Creature Lore — Foundry V14 / RMU.
 * Joueur -> jet RMU blind -> consultation MJ du Compendium -> MP narratif.
 * No mechanical result or lore source ID in public ChatMessages.
 */
const MODULE_ID = 'merp-ui';
const LORE_PACK = 'merp-ui.merp-ui-lore';
const DRAG_TYPE = 'application/x-merp-ui-lore';
const LORE = Object.freeze({
  creature: {skill:'Creature Lore',label:'Beast and Creature Lore'},
  region: {skill:'Region Lore', label:'Region Lore'},
  historic: {skill:'Historic Lore', label:'Historic Lore'},
  racial: {skill:'Racial Lore', label:'Racial Lore'}
});
const OUTCOMES = Object.freeze([
  ['absoluteFailure','Échec absolu'], ['failure','Échec'],
  ['partialSuccess','Succès partiel'], ['success','Succès'],
  ['absoluteSuccess','Succès absolu']
]);
const LORE_LABELS = Object.freeze({creature:'Connaissance des Bêtes et des Créatures',region:'Connaissance Régionale',historic:'Connaissance Historique',racial:'Connaissance des Races'});
const loreLabel = key => tr(LORE_LABELS[key] ?? key, LORE[key]?.label ?? key);
const OUTCOME_EN = Object.freeze({absoluteFailure:'Absolute failure',failure:'Failure',partialSuccess:'Partial success',success:'Success',absoluteSuccess:'Absolute success'});
const outcomeLabel = key => tr(OUTCOMES.find(([k])=>k===key)?.[1] ?? key, OUTCOME_EN[key] ?? key);
const familyLabel = key => ({region:tr('Région','Region'),historic:tr('Histoire','History'),racial:tr('Race','Race'),cultural:tr('Culture','Culture')})[key] ?? key;
const reliabilityLabel = key => ({exact:tr('Exact','Accurate'),errone:tr('Erroné','Incorrect')})[key] ?? key;
const specializationDisplay = (key, value) => {
  const normal = String(value??'').trim().toLowerCase().replace(/’/g,"'");
  if(key==='creature' && Object.hasOwn(fieldLabels,value))return tr(...fieldLabels[value]);
  if(key==='creature')return ({Wolves:tr('Loups','Wolves'),Wargs:tr('Ouargues','Wargs'),'Meat-Eaters':tr('Carnivores — général','Meat-Eaters — general'),'Undead Beings':tr('Morts-vivants — général','Undead Beings — general')})[value]??value;
  if(key==='region' && ['own','own region',"région d'origine",'propre région'].includes(normal)) return tr('Région d’origine','Own region');
  if(key==='racial' && ['own culture',"culture d'origine"].includes(normal)) return tr('Culture d’origine','Own culture');
  return value;
};
// Metadata labels are display-only: the variant key stored in flags is unchanged.
async function variantDisplay(meta, key) {
  if(key==='*') return tr('Général','General');
  if(meta.regionKey) return tr(meta.regionLabelFr??meta.regionLabel,meta.regionLabel) ?? key;
  if(meta.raceKey || meta.cultureKey) {
    if(key==='culture-half-elves')return tr('Demi-Elfes','Half-elves');
    try {
      const catalogue=await loadModuleJson('data/merp-rmu/identity-localizations.json',{readOnly:true});
      const identity=catalogue.entries.find(e=>e.keys.includes(key));
      if(identity) return identity.names[configuredContentLanguage()] ?? key;
    } catch(error) {console.warn('[merp-ui] Lore identity label',error);}
    return tr(meta.raceLabel??meta.cultureLabelFr,meta.raceLabelEn??meta.cultureLabel) ?? meta.raceLabel ?? meta.cultureLabelFr ?? key;
  }
  return key;
}
const inFlight = new Set();
// Tracks only the messages authored by this client during the active native RMU roll.
// Serialize native roll creation per client and keep correlation tokens private.
const safeRolls = new Set();
const escapeHTML = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s=>String(s??'').trim().toLocaleLowerCase('fr');

const narrativeHTML = value=>String(value??'').split(/\n\s*\n/)
  .map(paragraph=>paragraph.trim()).filter(Boolean)
  .map(paragraph=>'<p><em>'+escapeHTML(paragraph)+'</em></p>').join('');

const gmNoteHTML = value=>escapeHTML(value).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');

const flag = (doc,key)=>doc?.flags?.[MODULE_ID]?.creatureLoreChat?.[key];
const loreFlags = data=>({[MODULE_ID]:{creatureLoreChat:data}});
const rawLore = doc => doc?.flags?.[MODULE_ID]?.creatureLoreTable ?? doc?.flags?.[MODULE_ID]?.creatureLoreEntry ?? {};
const gmIds = ()=>game.users.filter(u=>u.isGM).map(u=>u.id);
const neutralSpeaker = ()=>({alias:'MERP-UI · Lore',actor:null,token:null,scene:null});
const warn = msg=>ui.notifications.warn('MERP-UI Lore — '+msg);
function fail(e, where) {console.error(`[${MODULE_ID}] ${where}`,e);ui.notifications.error(`MERP-UI Lore — ${e?.message??e}`);}
function authorId(message) {
  for(const ref of [message?.author,message?._source?.author,message?.user,message?._source?.user]) {
    const id=typeof ref==='string'?ref:ref?.id;
    if(id) return id;
  }
  return null;
}
function gmAuthored(message) {return !!game.users.get(authorId(message))?.isGM;}
function isOffer(message) {return flag(message,'kind')==='public-offer' && gmAuthored(message)
  && !!LORE[flag(message,'loreKey')] && /^[A-Za-z0-9]{16,32}$/.test(flag(message,'requestId')??'');}
function currentCreature(actor) {
  const data=actor?.flags?.['merp-ui']?.creatureLore;
  return actor?.type==='Creature' && typeof data?.key==='string' && data.key.length>0 && typeof data?.lore==='object';
}
function specialOf(item) {return String(item?.system?.specialization??item?.specialization??'').trim();}
// Exact RMU skill identity, including names found on French-language Actors.
// A generic 'Lore' skill is eligible only with a matching specialisation.
const LORE_SKILL_ALIASES=Object.freeze({
  creature:['creature lore','beast lore','savoir en créatures','connaissance des créatures','connaissance des bêtes','connaissance des bêtes et des créatures'],
  historic:['historic lore','historical lore','connaissance historique','connaissances historiques'],
  region:['region lore','connaissance régionale','connaissances régionales'],
  racial:['racial lore','connaissance raciale','connaissances raciales','connaissance des races']
});
function matchesLoreName(value,loreKey){
  const name=norm(value);
  return (LORE_SKILL_ALIASES[loreKey]??[]).some(alias=>
    name===alias||name.startsWith(alias+' (')||name.startsWith(alias+' /')||name.startsWith(alias+':'));
}
function isSkill(item,loreKey) {
  if(!item||!LORE[loreKey] || (item?.type && norm(item.type)!=='skill')) return false;
  if(matchesLoreName(item.system?.name,loreKey)||matchesLoreName(item.name,loreKey)||matchesLoreName(item.system?.skillName,loreKey))return true;
  if(loreKey==='creature'||norm(item.name)!=='lore')return false;
  if(matchesLoreName(specialOf(item),loreKey))return true;
  return (item.system?.specializations??[]).some(value=>matchesLoreName(
    typeof value==='string'?value:(value?.name??value?.specialization??''),loreKey));
}
function choicesForUser(loreKey='region') {
  const output=[];
  for(const actor of game.actors.contents) {
    if(!actor.isOwner || actor.type==='Creature') continue;
    for(const item of actor.items) {
      if(!isSkill(item,loreKey)) continue;
      let specs=[];
      const explicit=specialOf(item);
      if(loreKey==='creature'&&!explicit)continue;
      if(explicit) specs=[explicit];
      else if(item.system?.hasSpecialization) {
        specs=(item.system?.specializations??[]).map(v=>typeof v==='string'?v:(v?.name??v?.specialization??'')).filter(Boolean);
      } else specs=[''];
      // Never offer an unrelated speciality of the generic RMU Lore skill.
      if(norm(item.name)==='lore')specs=specs.filter(v=>matchesLoreName(v,loreKey));
      // An unspecialised native RMU Historic Lore skill can still be selected;
      // derivedSkillFor remains responsible for confirming the exact RMU skill.
      else if(!specs.length&&loreKey==='historic')specs=[''];
      for(const specialization of new Set(specs)) output.push({actorId:actor.id,itemId:item.id,specialization,
        actorName:actor.name,itemName:item.name});
    }
  }
  const assigned=game.user.character?.id;
  output.sort((a,b)=>Number(b.actorId===assigned)-Number(a.actorId===assigned)
    || a.actorName.localeCompare(b.actorName,loreLanguage()) || a.itemName.localeCompare(b.itemName,loreLanguage()));
  return output;
}
async function chooseOption({title,lead,items,name='choice',ok=tr('Valider', 'Confirm'),foot=''}) {
  if(!items.length) return null;
  const options=items.map((x,i)=>`<option value="${i}">${escapeHTML(x.label)}</option>`).join('');
  const form=await foundry.applications.api.DialogV2.input({
    window:{title},
    content:`<p>${escapeHTML(lead)}</p><div class="form-group"><label>${escapeHTML(title)}</label>
      <select name="${escapeHTML(name)}" required>${options}</select></div>
      ${foot?`<p class="hint">${escapeHTML(foot)}</p>`:''}`,
    ok:{label:ok},rejectClose:false
  });
  if(!form) return null;
  const raw=typeof form.get==='function'?form.get(name):form[name];
  if(raw===null||raw===undefined||raw==='')return null;
  const index=Number(raw);
  return Number.isInteger(index)?(items[index]??null):null;
}
function offerHelpHTML(options) {
  return offerInstructions(options).split('\n\n').map(paragraph=>{
    const help=escapeHTML(paragraph)
      .replace(/(?:100|50|25) ?%|[−+]\d+/g,amount=>'<strong>'+amount+'</strong>')
      .replace(/« Autre Modificateur »|“Other Modifier”/g,field=>'<strong>'+field+'</strong>');
    return '<p>'+help+'</p>';
  }).join('');
}
async function publishOffer(actor,loreKey='region',familyHint=null) {
  if(familyHint && !(loreKey==='racial'&&['racial','cultural'].includes(familyHint)))
    throw new Error(tr('Catégorie de Racial Lore invalide.', 'Invalid Racial Lore category.'));
  if(!game.user.isGM) return warn(tr('Seul le Meneur peut proposer une connaissance.', 'Only the GM may offer a Lore check.'));
  let speciesData=null;
  if(loreKey==='creature'){
    try{speciesData=await prepareSpeciesOffer(actor);}catch(error){fail(error,'identification');return null;}
    if(!speciesData)return null;
  }else if(!currentCreature(actor) || !actor.flags?.['merp-ui']?.creatureLore?.lore?.[loreKey]) {
    return warn(tr('Aucune connaissance MERP-UI de ce type n’est déclarée sur cette créature.', 'No MERP-UI Lore of this kind is defined for this creature.'));
  }
  const publicOptions=speciesData?{mode:speciesData.species.mode,modifier:speciesData.species.modifier}:{};
  const sourceData=speciesData??{sourceActorUuid:actor.uuid,creatureKey:actor.flags['merp-ui'].creatureLore.key};
  const requestId=foundry.utils.randomID(24);
  let privateRef=null;
  try {
    privateRef=await ChatMessage.create({author:game.user.id,speaker:neutralSpeaker(),whisper:gmIds(),
      content:`<p><strong>${tr('MERP-UI · Référence privée', 'MERP-UI · Private reference')}</strong> — ${escapeHTML(actor.name)}, ${escapeHTML(loreLabel(loreKey))}.</p>`,
      flags:loreFlags({kind:'private-reference',requestId,...sourceData,loreKey,familyHint})});
    const offer=await ChatMessage.create({author:game.user.id,speaker:neutralSpeaker(),
      content:`<section class="merp-lore-chat-card" data-merp-lore-request="${requestId}">
        <header>${tr('MERP-ui · Test de connaissance',
      'MERP-ui · Lore check')}</header>
        <p>${tr('Faites appel à votre', 'Draw on your')} <strong>${escapeHTML(loreLabel(loreKey))}</strong>.</p>
        ${speciesData?offerHelpHTML(publicOptions):''}
        <button class="merp-lore-chat-roll" type="button">${publicOptions.mode==='tiers'?tr('Consulter mes connaissances',
      'Recall what I know'):tr('🎲 Lancer un jet secret RMU', '🎲 Make a secret RMU roll')}</button></section>`,
      flags:loreFlags({kind:'public-offer',requestId,loreKey,...publicOptions})});
    ui.notifications.info(tr('Test proposé · ', 'Lore request published: ')+loreLabel(loreKey));
    return offer;
  } catch(e){if(privateRef)try{await privateRef.delete();}catch{};fail(e,'publication');return null;}
}
function findMessage(kind,requestId,predicate=()=>true){
  return game.messages.contents.find(m=>flag(m,'kind')===kind&&flag(m,'requestId')===requestId&&predicate(m));
}
async function playerBlindRoll(offer) {
  if(!isOffer(offer))return warn(tr('Carte Lore non reconnue comme émise par un MJ.', 'This Lore card is not recognised as a GM offer.'));
  const requestId=flag(offer,'requestId'),loreKey=flag(offer,'loreKey');
  const pilot=loreKey==='creature',mode=flag(offer,'mode'),modifier=flag(offer,'modifier');
  const tiers=pilot&&mode==='tiers';
  const eligible=choicesForUser(loreKey);
  if(!eligible.length){
    await foundry.applications.api.DialogV2.prompt({
      window:{title:tr('Personnage et connaissance — compétence introuvable', 'Character and knowledge — skill not found')},
      content:tr(`<p>Aucun des personnages que vous contrôlez ne dispose d’une compétence RMU <strong>${escapeHTML(loreLabel(loreKey))}</strong> identifiable.</p><p>Vérifiez le nom et la spécialisation de cette compétence sur la fiche du personnage. Aucun jet n’a été lancé.</p>`, `<p>None of the characters you control has an identifiable RMU <strong>${escapeHTML(loreLabel(loreKey))}</strong> skill.</p><p>Check the skill name and specialisation on the character sheet. No roll has been made.</p>`),
      ok:{label:tr('Compris', 'Understood')},rejectClose:false
    });
    return;
  }
  const choice=await chooseOption({title:tr('Personnage et spécialisation',
      'Character and specialisation'),lead:tr('Choisissez un personnage que vous contrôlez et une spécialisation figurant sur sa fiche.',
      'Choose a character you control and a specialisation listed on their sheet.'),
    items:eligible.map(x=>({...x,label:`${x.actorName} — ${loreLabel(loreKey)}${x.specialization?' / '+specializationDisplay(loreKey,x.specialization):''}`})),
    ok:pilot?tr('Continuer','Continue'):tr('🎲 Lancer le jet RMU secret', '🎲 Make the secret RMU roll'),foot:tiers?tr('Le Meneur vous indiquera ce que votre personnage sait déjà.','The GM will tell you what your character already knows.'):tr('Seul le Meneur voit le résultat du jet. Il choisira les informations à vous transmettre en privé.',
      'Only the GM sees the result of the roll. They will decide what to share with you privately.')});
  if(!choice)return;
  const actor=game.actors.get(choice.actorId),item=actor?.items?.get(choice.itemId);
  if(!actor?.isOwner||!isSkill(item,loreKey)||(pilot&&specialOf(item)!==choice.specialization)||(!specialOf(item)&&choice.specialization&& !item.system?.specializations?.length)){
    return warn(tr('Choix de compétence non autorisé ou modifié.', 'Skill choice is no longer authorised or has changed.'));
  }
  const userId=game.user.id;
  if(pilot&&!primaryActiveGM())return warn(tr('Un Meneur doit être connecté.','An active GM is required.'));
  // In the pilot the acknowledgement follows native confirmation and precedes the die.
  // Prevents repeated clicks without needing a blind message visible to its author.
  const existing=findMessage('player-request',requestId,m=>(pilot||authorId(m)===userId)&&flag(m,'actorId')===actor.id);
  if(existing)return warn(tr('Ce personnage a déjà répondu à cette invitation.', 'This character has already responded to this invitation.'));
  const pending=`${requestId}:${userId}:${actor.id}`;
  if(inFlight.has(pending))return;
  inFlight.add(pending);
  let started=null;
  try{
    const api=game.system?.api;
    if(!tiers&&typeof api?.rmuTokenSkillAction!=='function')throw new Error(tr('API native RMU indisponible.', 'Native RMU API unavailable.'));
    // Do not create a "started" message until the actual skill is known.
    const derived=await derivedSkillFor(actor,item,choice.specialization);
    if(pilot&&specialOf(derived)!==choice.specialization)throw Error(tr('Spécialisation RMU introuvable.','RMU specialisation unavailable.'));
    const token=globalThis.canvas?.tokens?.placeables?.find(t=>t.actor?.id===actor.id&&t.actor?.isOwner&&(!pilot||t.document?.actorLink===true))??null;
    const start=async (manual=null)=>{
      if(pilot&&(!primaryActiveGM()||!actor.isOwner||specialOf(actor.items.get(item.id))!==choice.specialization))
        throw Error(tr('Le Meneur ou la spécialisation est indisponible.','GM or specialisation unavailable.'));
      if(findMessage('player-request',requestId,m=>(pilot||authorId(m)===userId)&&flag(m,'actorId')===actor.id))throw Error(tr('Demande déjà engagée.','Request already started.'));
      started=await ChatMessage.create({author:userId,speaker:neutralSpeaker(),
        whisper:[...new Set([...gmIds(),userId])],
        content:`<section class="merp-lore-chat-card merp-lore-pending" data-merp-lore-request="${requestId}">
          <header>${tr('MERP-UI · Consultation engagée', 'MERP-UI · Lore check started')}</header>
          <p>${escapeHTML(actor.name)} — ${escapeHTML(loreLabel(loreKey))}${choice.specialization?' / '+escapeHTML(specializationDisplay(loreKey,choice.specialization)):''}</p>
          <p>${tiers?tr('Le Meneur consulte vos connaissances.','The GM is checking your prior knowledge.'):tr('Seul le Meneur voit le résultat du jet. Il choisira les informations à vous transmettre en privé.',
      'Only the GM sees the result of the roll. They will decide what to share with you privately.')}</p></section>`,
        flags:loreFlags({kind:'player-request',requestId,actorId:actor.id,skillItemId:item.id,
          specialization:choice.specialization,loreKey,...(pilot?{manual}:{})})});
      if(!started)throw new Error(tr('Impossible de publier la demande de jet.', 'Unable to publish the roll request.'));
    };
    if(tiers){
      await start();
      await sendGMResult(started,null,false,null);
      return;
    }
    const guarded=await rollNativeBlind(async activate=>{
      if(pilot)return performSpeciesCheck({actor,token,derived,modifier,lang:loreLanguage(),
        confirmed:async manual=>{await start(manual);await activate(started.id);}});
      await start();
      await activate();
      return api.rmuTokenSkillAction(token,derived,{
        actor,asLore:true,prompt:false,rollMode:'blind',messageMode:'blind'
      });
    },pilot?actor.id:null);
    if(!started)return; // The native dialog was cancelled. No dice, no spent offer.
    // IMPORTANT: On Foundry V14, a blind ChatMessage is normally NOT replicated
    // to its author. The player can therefore get zero messages from the
    // createChatMessage hook even when RMU published a perfectly good blind roll.
    // NEVER mark that as a failed roll. Let the GM client find and verify it.
    const localConfirmation=guarded.messages.length > 0 && guarded.messages.every(m=>
      m.blind && m.whisper.length>0 && m.whisper.every(id=>gmIds().includes(id)));
    const outcome=suggestedOutcome(guarded.value);
    await sendGMResult(started,outcome,localConfirmation,
      guarded.messages.length ? null : tr('Carte aveugle non visible depuis le client joueur : contrôle à réaliser côté MJ.', 'Blind card not visible on the player client: the GM must check it.'),
      guarded.messages.map(m=>m.id).filter(Boolean),guarded.rollToken);
    ui.notifications.info(tr('Jet secret transmis au Meneur.', 'The GM has received your secret roll.'));
  } catch(e){
    fail(e,'jet secret joueur');
    if(started)try{await sendGMResult(started,null,false,e?.message??String(e));}catch(err){fail(err,'compte rendu au MJ');}
  } finally{inFlight.delete(pending);}
}
/**
 * Force the *native RMU* chat output to Blind GM Roll, before its creation.
 * V14: core.messageMode, options.messageMode and the ChatMessage blind/whisper fields.
 * The temporary hook applies only to chat authored by this client inside this call.
 * The previous client mode is restored even when RMU throws.
 * Never use a post-publication message.update() as a privacy measure.
 */
async function rollNativeBlind(rollFn,actorId=null){
  const token=foundry.utils.randomID(24);
  if(safeRolls.size)throw new Error(tr('Un autre jet secret MERP-UI est déjà engagé sur ce client.', 'Another secret MERP-UI roll is already in progress on this client.'));
  safeRolls.add(token);
  let previousMode;
  const sent=new Map();
  let modeChanged=false,active=false,playerRequestId;
  const guard=(doc,data,options,userId)=>{
    if(userId!==game.user.id || data?.flags?.[MODULE_ID]?.creatureLoreChat)return;
    if(actorId&&(!data?.flags?.rmu?.maneuver||(data?.speaker?.actor&&data.speaker.actor!==actorId)))return;
    // Marker is an opaque correlation token, NOT a mechanical result. Chat
    // creation remains private to the GM before saving the native message.
    doc.updateSource({blind:true,whisper:gmIds(),flags:{
      ...(doc.flags??data?.flags??{}),
      [MODULE_ID]:{...(doc.flags?.[MODULE_ID]??data?.flags?.[MODULE_ID]??{}),creatureLoreChat:{nativeRollToken:token,...(actorId?{playerRequestId}:{})}}
    }});
  };
  const captured=(message)=>{
    if(flag(message,'nativeRollToken')!==token)return;
    if(message.id)sent.set(message.id,message);
  };
  const activate=async request=>{
    if(active)throw Error('Repeated roll confirmation');
    active=true;
    playerRequestId=request;
    Hooks.on('preCreateChatMessage',guard);
    Hooks.on('createChatMessage',captured);
    previousMode=game.settings.get('core','messageMode');
    if(previousMode!=='blind'){
      await game.settings.set('core','messageMode','blind');
      modeChanged=true;
    }
  };
  try{
    const value=await rollFn(activate);
    // A created message (not a preCreate document) has its definitive ID.
    // Also scan game.messages in case the create hook arrived before registration.
    for(const message of game.messages.contents){
      if(flag(message,'nativeRollToken')===token&&message.id)sent.set(message.id,message);
    }
    return {value,rollToken:token,messages:[...sent.values()].map(m=>({
      id:m.id,blind:m.blind===true,whisper:[...(m.whisper??[])]
    }))};
  }finally{
    Hooks.off('preCreateChatMessage',guard);
    Hooks.off('createChatMessage',captured);
    try{if(modeChanged)await game.settings.set('core','messageMode',previousMode);}catch(e){
      console.error(`[${MODULE_ID}] Impossible de restaurer core.messageMode`,e);
      warn(tr('Le mode de chat précédent n’a pas pu être restauré.', 'The previous chat mode could not be restored.'));
    }
    safeRolls.delete(token);
  }
}
async function sendGMResult(started,suggested,verified,error,nativeMessageIds=[],rollToken=null){
  const info=flag(started,'requestId');
  if(!info||!LORE[flag(started,'loreKey')])throw new Error(tr('Référence de demande invalide.', 'Invalid request reference.'));
  const species=flag(started,'loreKey')==='creature';
  // For the GM only. The result category is stored only in a blind GM message.
  // A conscientious GM still verifies the suggested category against the native RMU card.
  await ChatMessage.create({author:game.user.id,speaker:neutralSpeaker(),
    ...ChatMessage.applyMode({
      content:`<section class="merp-lore-chat-card merp-lore-gm-request" data-merp-lore-request="${escapeHTML(info)}">
        <header>${species?tr('Meneur · Identification','GM · Identification'):tr('MJ · Jet de Lore effectué', 'GM · Lore roll completed')}</header>
        <p>${tr('Le récit reste privé jusqu’à votre validation. Si la carte manque, vérifiez le résultat ici.', 'The narrative stays private until you approve it. If the card is missing, review the result here.')}</p>
        <button class="merp-lore-gm-review" type="button">${tr('Vérifier la demande', 'Review request')}</button></section>`,
      flags:loreFlags({kind:'player-roll-complete',requestId:info,
        playerRequestId:started.id,actorId:flag(started,'actorId'),
        skillItemId:flag(started,'skillItemId'),specialization:flag(started,'specialization'),
        loreKey:flag(started,'loreKey'),suggestedOutcome:suggested,blindVerified:verified,
        nativeMessageIds:Array.isArray(nativeMessageIds)?nativeMessageIds:[],
        rollToken:typeof rollToken==='string'?rollToken:null,
        error:String(error??'')})
    },'blind'),blind:true,whisper:gmIds()
  });
}
async function sourceFor(requestId) {
  const privateRef=findMessage('private-reference',requestId,m=>gmAuthored(m));
  if(!privateRef || !/^[A-Za-z0-9]{16,32}$/.test(requestId||'')) throw new Error(tr('Référence MJ introuvable.', 'GM reference not found.'));
  const sourceUuid=flag(privateRef,'sourceActorUuid');
  const creature=await fromUuid(sourceUuid);
  const subject=flag(privateRef,'creatureKey');
  if(flag(privateRef,'loreKey')==='creature' && Object.hasOwn(loreIndex,subject)){
    const entry=loreIndex[subject];
    if(sourceUuid!=='Compendium.merp-ui.merp-ui-bestiary.JournalEntry.'+entry.id ||
      creature?.documentName!=='JournalEntry' || creature.id!==entry.id || speciesSubject(creature)!==subject)
      throw Error(tr('Notice du bestiaire introuvable ou incohérente.','Missing or inconsistent bestiary entry.'));
    return {creature,subject,species:flag(privateRef,'species'),loreKey:'creature',familyHint:null};
  }
  if(!currentCreature(creature)) throw new Error(tr('Créature de la demande indisponible.', 'Requested creature unavailable.'));
  if(creature.flags['merp-ui'].creatureLore.key!==flag(privateRef,'creatureKey'))throw new Error(tr('Référence de créature incohérente.', 'Inconsistent creature reference.'));
  return {creature,species:flag(privateRef,'species'),loreKey:flag(privateRef,'loreKey'),familyHint:flag(privateRef,'familyHint')??null};
}
function skillMatches(derived,embedded,specialization) {
  if(!derived||!embedded)return false;
  const id=derived._embeddedId??derived.system?._embeddedId??derived.id??derived._id??derived.itemId??derived.item?.id;
  if((derived._embeddedId||derived.system?._embeddedId)&&isSkill(embedded,'creature'))return id===embedded.id&&specialOf(derived)===specialization;
  const technicalMatch=norm(derived.name)===norm(embedded.system?.name??embedded.name) || norm(derived.name)===norm(embedded.name) ||
    Object.keys(LORE).some(key=>matchesLoreName(derived.name,key)&&matchesLoreName(embedded.name,key));
  return Boolean((id&&id===embedded.id) || (technicalMatch&&specialOf(derived)===specialization));
}
async function derivedSkillFor(actor,item,specialization){
  if(typeof actor.hudDeriveExtendedData!=='function')throw new Error(tr('RMU hudDeriveExtendedData() absent.', 'RMU hudDeriveExtendedData() is missing.'));
  await actor.hudDeriveExtendedData();
  const skills=actor.system?._skills;
  if(!Array.isArray(skills))throw new Error(tr('actor.system._skills ne contient pas le tableau attendu.', 'actor.system._skills does not contain the expected array.'));
  const matches=skills.filter(v=>skillMatches(v,item,specialization));
  if(matches.length===1)return matches[0];
  const exact=matches.filter(v=>specialOf(v)===specialization);
  if(exact.length===1)return exact[0];
  throw new Error(tr('Impossible de sélectionner le skill RMU exact : ', 'Unable to select the exact RMU skill: ')+item.name+' / '+specialization);
}
function flattenCandidates(resolved){
  const values=[];const visited=new WeakSet();
  const visit=(v,level=0)=>{
    if(v==null||level>3)return;
    if(typeof v==='string'){values.push(v);return;}
    if(typeof v!=='object'||visited.has(v))return;
    visited.add(v);
    for(const key of ['decision','outcome','resultType','successLevel','successType','result','maneuverResult','resultName','label','name','title','text']){
      const child=v[key];
      if(typeof child==='string')values.push(child);
      else if(child&&typeof child==='object')visit(child,level+1);
    }
  };visit(resolved);return values;
}
function suggestedOutcome(resolved){
  for(const raw of flattenCandidates(resolved)){
    const s=norm(raw.replace(/([a-z])([A-Z])/g,'$1 $2')).replace(/[\s_\-]+/g,' ');
    if(/absolute failure|échec absolu|critical failure/.test(s))return 'absoluteFailure';
    if(/absolute success|réussite absolue|succès absolu|critical success/.test(s))return 'absoluteSuccess';
    if(/partial success|réussite partielle|succès partiel/.test(s))return 'partialSuccess';
    if(/\bfailure\b|(?:^|\s)échec\b/.test(s))return 'failure';
    if(/\bsuccess\b|\bréussite\b|\bsuccès/.test(s))return 'success';
  }
  return null;
}
function cultureCandidates(actor){
  const candidates=[];
  const add=(v)=>{if(typeof v==='string'&&v.startsWith('culture-')&&!candidates.includes(v))candidates.push(v);};
  const f=actor.flags?.['merp-ui']??{};
  for(const x of [f.cultureKey,f.culture?.key,actor.system?.culture?.key,actor.system?.cultureKey])add(x);
  for(const item of actor.items??[]){
    if(item.type==='culture'||/culture/i.test(item.type??'')){
      add(item.flags?.['merp-ui']?.key);add(item.system?.cultureKey);add(item.system?.key);
    }
  }
  return candidates;
}
// A single private RollTable per creature; keep all Lore kinds inside it.
async function getCreatureTable(creatureKey){
  const pack=game.packs.get(LORE_PACK);
  if(!pack||pack.documentName!=='RollTable')throw new Error(tr('Compendium Creature Lore introuvable.', 'Creature Lore compendium not found.'));
  const id={wolf:'7JWt3bPc6Y1caPuJ',warg:'117558b93eeff76b'}[creatureKey];
  const table=id && await pack.getDocument(id);
  if(!table||rawLore(table).creatureKey!==creatureKey||rawLore(table).loreKey!=='all')
    throw new Error(tr('Table de Lore inaccessible.', 'Lore table unavailable.'));
  return table;
}
const loreFamily = result=>{
  const meta=rawLore(result);
  return meta.loreKind??(meta.loreKey==='racial'&&meta.cultureKey?.startsWith('culture-')?'cultural':meta.loreKey);
};
const loreLanguage=()=>configuredContentLanguage();
async function translatedLore(entry){
  const meta=rawLore(entry), lang=loreLanguage();
  // Only legacy untranslated Warg racial entries require the approved catalogue.
  // A rebuilt, fully bilingual pack resolves directly from its native flags.
  const catalogue=lang==='en' && needsWargRacialTranslation(meta)
    ? await loadModuleJson('data/merp-rmu/warg-racial-lore-en.json',{readOnly:true}) : null;
  return resolveLoreNarrative(meta,entry.description,lang,catalogue,entry.id??entry._id);
}
async function getTableEntries(creatureKey,loreKey,variantKey='*',family=null){
  const table=await getCreatureTable(creatureKey);
  const kind=family??(loreKey==='racial'?(variantKey.startsWith('race-')?'racial':'cultural'):loreKey);
  const results=[...table.results].filter(result=>{
    const meta=rawLore(result);
    if(meta.loreKey!==loreKey||loreFamily(result)!==kind)return false;
    if(kind==='racial')return (meta.raceKey??'*')===variantKey;
    if(kind==='cultural')return (meta.cultureKey??'*')===variantKey;
    if(kind==='region')return (meta.regionKey??'*')===variantKey;
    return variantKey==='*';
  });
  return {table,results};
}
const raceAliases={
 'race-humans':['men','humans','hommes','humains','hildor'],
 'race-dunedain':['dunedain','dúnedain','dunedain of arnor','dunedain of gondor'],
 'race-elves':['elves','elfes','quendi'],
 'race-khazad':['dwarves','nains','khazad'],
 'race-hobbits':['hobbits','periannath'],
 'race-half-elves':['half-elves','demi-elfes','peredhil'],
 'race-petty-dwarves':['petty-dwarves','petits-nains','noegyth nibin'],
 'race-umli':['umli','demi-nains'],
 'race-orcs':['orcs','orques','yrch'],
 'race-half-orcs':['half-orcs','demi-orcs'],
 'race-trolls':['trolls','tereg'],
 'race-half-trolls':['half-trolls','demi-trolls']
};
const normalizedTopic =value=>norm(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019]/g,"'").replace(/\s+/g,' ').trim();
async function pickRacialVariant(actor,creatureKey,specialization,{automatic=false,familyHint=null}={}){
  const table=await getCreatureTable(creatureKey);
  const races=new Map(),cultures=new Map();
  for(const result of table.results){
    const meta=rawLore(result);
    if(meta.loreKey!=='racial')continue;
    if(loreFamily(result)==='racial')races.set(meta.raceKey??'*',meta.raceLabel??meta.raceKey??tr('Général', 'General'));
    if(loreFamily(result)==='cultural'&&meta.cultureKey?.startsWith('culture-'))
      cultures.set(meta.cultureKey,meta.cultureLabelFr??meta.cultureKey);
  }
  if(familyHint==='racial')cultures.clear();
  if(familyHint==='cultural')races.clear();
  const name=normalizedTopic(specialization);
  const matchingRace=[...races.keys()].filter(key=>
    key!=='*'&&raceAliases[key]?.some(alias=>normalizedTopic(alias)===name));
  if(matchingRace.length===1)return {kind:'racial',key:matchingRace[0]};
  const ownedCulture=cultureCandidates(actor).filter(key=>cultures.has(key));
  if(/^(own culture|culture d'origine|culture d’origine)$/.test(name)&&ownedCulture.length===1)
    return {kind:'cultural',key:ownedCulture[0]};
  if(name==='own culture'&&cultures.has('culture-half-elves') &&
    (actor.items??[]).some(i=>i.type==='race'&&/half[-\s]?elf|demi[-\s]?elf/i.test(i.name)))
    return {kind:'cultural',key:'culture-half-elves'};
  if(name){
    const matched=[...cultures].filter(([key,label])=>
      normalizedTopic(label)===name||
      normalizedTopic(key.replace(/^culture-/,'').replace(/-/g,' '))===name);
    if(matched.length===1)return {kind:'cultural',key:matched[0][0]};
  }
  if(creatureKey==='wolf'&&races.has('*')&&automatic)return {kind:'racial',key:'*'};
  if(automatic)return null;
  const choices=(await Promise.all([
    ...[...races].map(async ([key,label])=>({key:'racial:'+key,label:'Race — '+await variantDisplay({raceKey:key,raceLabel:label},key)})),
    ...[...cultures].map(async ([key,label])=>({key:'cultural:'+key,label:'Culture — '+await variantDisplay({cultureKey:key,cultureLabelFr:label},key)+
      (ownedCulture.includes(key)?tr(' (du personnage)', ' (character’s own)'):'')}))
  ])).sort((a,b)=>a.label.localeCompare(b.label,loreLanguage()));
  if(!choices.length)throw new Error(tr('Aucune variante raciale ou culturelle.', 'No racial or cultural variant.'));
  const selected=await chooseOption({
    title:tr('Connaissance des Races — Race ou culture', 'Racial Lore — Race or culture'),
    lead:tr('Confirmez le domaine que le personnage a étudié.', 'Confirm the field actually studied by the character.'),
    items:choices,ok:tr('Continuer', 'Continue')});
  if(!selected)return null;
  const i=selected.key.indexOf(':');
  return {kind:selected.key.slice(0,i),key:selected.key.slice(i+1)};
}

/**
 * Both Wolf and Warg now have 32 regional variants. Match the RMU
 * specialisation when unambiguous; otherwise ask the GM rather than
 * supplying a result from a random neighbouring region.
 */
async function pickCreatureRegion(creatureKey,specialization,{automatic=false}={}) {
  const table=await getCreatureTable(creatureKey);
  const regions=new Map();
  for(const entry of table.results){
    if(loreFamily(entry)!=='region')continue;
    const meta=rawLore(entry);
    if(meta.regionKey && !regions.has(meta.regionKey))
      regions.set(meta.regionKey,{key:meta.regionKey,label:(loreLanguage()==='fr'?meta.regionLabelFr:null)||meta.regionLabel||meta.regionKey});
  }
  const options=[...regions.values()].sort((a,b)=>a.label.localeCompare(b.label,loreLanguage()));
  if(options.length!==32)throw new Error(creatureKey+' Region Lore: 32 regional variants expected.');
  const normalise=value=>norm(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/^region lore\s*[:\/\-]?\s*/,'').trim();
  const desired=normalise(specialization);
  const matches=desired.length>2?options.filter(x=>{
    const key=normalise(x.label);
    return key===desired || key.startsWith(desired+' ') ||
      (key.includes(' — ') && key.split(' — ').some(part=>part===desired)) ||
      (desired.startsWith(key+' '));
  }):[];
  if(matches.length===1)return matches[0].key;
  if(automatic)return null;
  const chosen=await chooseOption({
    title:loreLabel('region')+' — '+(creatureKey==='wolf'?tr('Loup','Wolf'):tr('Ouargue','Warg')),lead:tr('Sélectionnez le territoire que le personnage connaît.', 'Select the territory corresponding to the character’s knowledge.'),
    items:options,ok:tr('Consulter la région', 'Consult region'),
    foot:tr('Cette sélection ne modifie pas le résultat du jet RMU.', 'This selection does not change the RMU roll result.')
  });
  return chosen?.key??null;
}

async function pickOutcome(resolved){
  const preferred=suggestedOutcome(resolved);
  const choices=OUTCOMES.map(([key,label])=>({key,label:(key===preferred?'★ ':'')+outcomeLabel(key)}));
  choices.sort((a,b)=>Number(b.key===preferred)-Number(a.key===preferred));
  return (await chooseOption({title:tr('Degré RMU constaté', 'Confirmed RMU outcome'),
    lead:preferred?tr('Vérifiez que le résultat proposé correspond à celui de la carte RMU du Meneur.', 'Check the suggested outcome against the GM’s RMU card.'):tr('Sélectionnez le résultat indiqué sur la carte RMU du Meneur.', 'Read the GM’s RMU roll card and select its actual outcome.'),
    items:choices,ok:tr('Consulter la table', 'Consult table'),foot:tr('Ce choix ne relance aucun dé. Il confirme uniquement le résultat du jet existant.', 'This choice does not reroll the dice. It only confirms the existing roll outcome.')}))?.key??null;
}
/**
 * The receiving GM checks that native RMU messages exist and are actually blind.
 * A client-provided outcome is never automatically used when the native RMU card
 * explicitly disagrees. Unrecognized or ambiguous outcomes require GM review.
 */
function nativeRollDiagnostics(complete,started){
  const ids=flag(complete,'nativeMessageIds');
  const token=flag(complete,'rollToken');
  const viaIds=Array.isArray(ids)?ids.map(id=>game.messages.get(id)).filter(Boolean):[];
  const viaToken=typeof token==='string'&&token.length>=16
    ?game.messages.contents.filter(m=>flag(m,'nativeRollToken')===token):[];
  const native=[...new Map([...viaIds,...viaToken].map(m=>[m.id,m])).values()];
  if(!native.length)return {verified:false,native,reason:tr('la carte du jet secret est introuvable côté MJ (marqueur de corrélation absent)', 'the secret roll card cannot be found on the GM client (missing correlation marker)')};
  if(native.some(m=>!m.blind || !Array.from(m.whisper??[]).length
    ||Array.from(m.whisper??[]).some(id=>!gmIds().includes(id))))
    return {verified:false,native,reason:tr('une carte RMU n’est pas blind/GM-only', 'an RMU card is not blind/GM-only')};
  if(native.some(m=>authorId(m)!==authorId(started)))
    return {verified:false,native,reason:tr('les auteurs du jet et de la demande ne correspondent pas', 'the roll and request authors do not match')};
  return {verified:true,native,reason:'ok'};
}
function confirmedOutcome(complete,started,{automatic=false}={}) {
  const nativeCheck=nativeRollDiagnostics(complete,started);
  if(!nativeCheck.verified)return null;
  const native=nativeCheck.native;
  const hint=flag(complete,'suggestedOutcome');
  const observations=[...new Set(native.map(m=>{
    const content=String(m.content??'').replace(/<[^>]*>/g,' ');
    // Use fields written by RMU in the message in addition to its HTML.
    // Never infer an outcome solely from a raw d100 without its modifiers.
    return suggestedOutcome({result:content}) || suggestedOutcome(m.flags?.rmu)
      || suggestedOutcome(m.system) || suggestedOutcome(m.rolls?.[0]?.options);
  }).filter(Boolean))];
  if(observations.length>1)return null;
  if(observations.length===1){
    if(hint&&hint!==observations[0])return null;
    return observations[0];
  }
  return OUTCOMES.some(([k])=>k===hint)?hint:null;
}
function primaryActiveGM() {
  return game.users.filter(u=>u.isGM&&u.active!==false).sort((a,b)=>a.id.localeCompare(b.id))[0]?.id??null;
}
function speciesDecision(card){
  // The result heading, not a number in the dice detail or a word in the description.
  const values=new Set();
  for(const html of [card.flags?.rmu?.spoiler?.result,card.content]){
    if(typeof html!=='string')continue;
    for(const match of html.matchAll(/<h2\b[^>]*class=["'][^"']*rmu-primary-container__title[^"']*["'][^>]*>([\s\S]*?)<\/h2>/gi)){
      const decision=suggestedOutcome(match[1].replace(/<[^>]*>/g,' '));
      if(decision)values.add(decision);
    }
  }
  return values.size===1?[...values][0]:null;
}
async function speciesCatalogs(){
  const pack=game.packs.get(LORE_PACK);
  if(pack?.documentName!=='RollTable')throw Error('MERP-UI · Creature Lore');
  const pairs=[['wolf','7JWt3bPc6Y1caPuJ'],['warg','117558b93eeff76b']];
  return Object.fromEntries(await Promise.all(pairs.map(async ([key,id])=>{
    const table=await pack.getDocument(id);
    const catalog=table?.flags?.[MODULE_ID]?.speciesLore;
    if(rawLore(table).creatureKey!==key||!rawLore(table).gmOnly||catalog?.subject!==key)
      throw Error(tr('Catalogue de Connaissance 2.3.2 introuvable.','Lore catalogue 2.3.2 not found.'));
    return [key,catalog];
  })));
}
async function bestiaryCatalogs(subject){
  const pack=game.packs.get(LORE_PACK);
  if(!game.user.isGM || pack?.documentName!=='RollTable')throw Error('MERP-UI · Creature Lore');
  const read=async key=>{
    const table=await pack.getDocument(loreIndex[key].id);
    const record=table?.flags?.[MODULE_ID]?.fieldLore;
    if(record?.subject!==key || !record.scene || !record.fields)
      throw Error(tr('Table de Connaissance du bestiaire introuvable.','Bestiary Lore table missing.'));
    return record;
  };
  const entry=loreIndex[subject];
  const record=await read(subject);
  const scenes={[subject]:record.scene};
  if(entry.named && entry.parent)scenes[entry.parent]=(await read(entry.parent)).scene;
  return {fields:record.fields,scenes};
}
function delivered(requestId,started){
  return findMessage('player-reveal',requestId,m=>gmAuthored(m)&&
    (flag(m,'playerRequestId')?flag(m,'playerRequestId')===started.id:flag(m,'recipientUserId')===authorId(started)));
}
async function reviewSpecies({complete,started,offer,source,actor,item,specialization,requester,automatic}){
  const requestId=flag(started,'requestId');
  const failCheck=reason=>{if(!automatic)warn(reason);return false;};
  const onlyGM=m=>m.blind===true&&m.whisper?.length&&Array.from(m.whisper).every(id=>gmIds().includes(id));
  if(!onlyGM(complete)||flag(started,'loreKey')!=='creature'||!specialization||specialOf(item)!==specialization||
    !['skillItemId','actorId','specialization'].every(key=>flag(complete,key)===flag(started,key)))
    return failCheck(tr('Demande de Connaissance incohérente.','Inconsistent Lore request.'));
  const cfg=source.species;
  if(!cfg||flag(offer,'mode')!==cfg.mode||flag(offer,'modifier')!==cfg.modifier)return false;
  if(primaryActiveGM()!==game.user.id)return failCheck(tr('Le Meneur actif assure l’envoi.','The primary GM handles delivery.'));
  const lock='check:'+requestId+':'+actor.id;
  if(inFlight.has(lock)||delivered(requestId,started))return false;
  inFlight.add(lock);
  try{
    if(findMessage('gm-review',requestId,m=>gmAuthored(m)&&flag(m,'actorId')===actor.id))return false;
    const subject=source.subject??source.creature.flags[MODULE_ID].creatureLore.key;
    const extended=Object.hasOwn(loreIndex,subject);
    const specialty=extended?specialization:specialtyFor(specialization,subject);
    let ranks,outcome=null;
    if(cfg.mode==='tiers'){
      const derived=await derivedSkillFor(actor,item,specialization);
      if(specialOf(derived)!==specialization)return false;
      ranks=await countedKnowledge(derived);
    }else{
      const check=nativeRollDiagnostics(complete,started);
      const token=flag(complete,'rollToken');
      const cards=check.native.filter(m=>m.flags?.rmu?.maneuver&&flag(m,'nativeRollToken')===token);
      if(!check.verified||cards.length!==1||!/^[a-zA-Z0-9]{16,32}$/.test(token??''))return failCheck(tr(
        'Carte RMU secrète introuvable ou ambiguë. Vérifiez le jet avant l’envoi.',
        'Blind RMU card missing or ambiguous. Check the roll before sending.'));
      const card=cards[0],native=card.flags.rmu,action=native.maneuver;
      ranks=native.lore?.skillRanks;
      if(card.speaker?.actor!==actor.id||!matchesLoreName(action.skillName,'creature')||
        !Number.isFinite(ranks)||ranks<0||speciesTiers[speciesTier(ranks)]!==native.lore?.tier||
        flag(card,'playerRequestId')!==started.id)
        return failCheck(tr('Vérifiez le personnage, la compétence et les rangs de la carte RMU.','Check actor, skill and ranks on the RMU card.'));
      outcome=speciesDecision(card);
      const hint=flag(complete,'suggestedOutcome');
      if(hint&&outcome!==hint)outcome=null; // Includes ambiguous localised Unusual Event headings.
      if(!outcome&&!automatic)outcome=await pickOutcome(null);
      if(!outcome)return false;
    }
    const catalogs=extended?await bestiaryCatalogs(subject):await speciesCatalogs();
    const resolve=extended?resolveBestiary:resolveSpecies;
    const result=resolve({catalogs,subject,specialty,ranks,outcome,packSize:cfg.packSize,allowName:cfg.allowName===true,
      visibility:cfg.visibility,mode:cfg.mode,lang:loreLanguage()});
    const label=tr(['Non formé','Novice','Étudiant','Savant','Expert','Sage'][result.tier],speciesTiers[result.tier]);
    const manual=flag(started,'manual');
    const summary=[actor.name,specializationDisplay('creature',specialization),label+' ('+ranks+')',outcome?outcomeLabel(outcome):tr('Sans jet','No roll'),
      cfg.visibility==='clear'?tr('À vue','Clear'):tr('Nuit noire','Pitch dark'),
      cfg.packSize?tr('Bêtes dans la scène ','Beasts in scene ')+cfg.packSize:'',
      outcome?tr('Modificateur(s) ','Modifier(s) ')+cfg.modifier+tr(' · Total saisi ',' · Total entered ')+manual:'',
      extended && loreIndex[subject].named?(result.named?tr('Nom inclus','Name included'):tr('Nom réservé au Meneur','Name withheld')):'',
      result.identified?tr('Espèce reconnue','Identified'):tr('Espèce incertaine','Uncertain')].filter(Boolean).join(' · ');
    await makePrivateReview({title:source.creature.name,summary,requestId,playerRequestId:started.id,
      recipientId:requester.id,actorId:actor.id,loreKey:'creature',outcome,
      text:result.text,safeText:result.safeText,needsReview:result.needsReview,
      falseLead:result.needsReview?(result.falseLead??catalogs[subject].error[loreLanguage()]):''});
    return true;
  }finally{inFlight.delete(lock);}
}
async function gmReview(complete,{automatic=false}={}) {
  if(!game.user.isGM||primaryActiveGM()!==game.user.id)return false;
  if(flag(complete,'kind')!=='player-roll-complete'){
    if(!automatic)warn(tr('Ce message ne correspond pas à un jet Lore achevé.', 'This message is not a completed Lore roll.'));
    return false;
  }
  const requestId=flag(complete,'requestId'),loreKey=flag(complete,'loreKey');
  const started=findMessage('player-request',requestId,m=>m.id===flag(complete,'playerRequestId'));
  if(!started)throw new Error(tr('Demande du joueur introuvable.', 'Player request not found.'));
  if(authorId(complete)!==authorId(started))throw new Error(tr('Auteur du compte rendu incohérent.', 'Report author does not match.'));
  const requester=game.users.get(authorId(started));
  if(!requester||!LORE[loreKey])throw new Error(tr('Demandeur ou compétence inconnu.', 'Unknown requester or skill.'));
  const offer=findMessage('public-offer',requestId,m=>isOffer(m)&&flag(m,'loreKey')===loreKey);
  if(!offer)throw new Error(tr('Invitation du Meneur introuvable.', 'GM invitation not found.'));
  const source=await sourceFor(requestId);
  if(source.loreKey!==loreKey)throw new Error(tr('La référence d’origine ne correspond pas.', 'The original reference does not match.'));
  const actor=game.actors.get(flag(started,'actorId'));
  const item=actor?.items?.get(flag(started,'skillItemId'));
  const specialization=flag(started,'specialization')??'';
  if(!actor||actor.type==='Creature'||!item||!isSkill(item,loreKey)||!actor.testUserPermission(requester,'OWNER'))
    throw new Error(tr('Personnage ou compétence du joueur invalide.', 'Invalid player character or skill.'));
  if(specialOf(item)&&specialOf(item)!==specialization)throw new Error(tr('Spécialisation incohérente.', 'Inconsistent specialisation.'));
  const already=findMessage('gm-review',requestId,m=>gmAuthored(m)&&flag(m,'playerRequestId')===started.id);
  if(already){
    // Pre-approval versions left some private results waiting for a GM.
    // Present those as fresh drafts only if they were never delivered.
    if(!flag(already,'status')&&!delivered(requestId,started)&&already.blind&&
       already.whisper?.length&&Array.from(already.whisper).every(id=>gmIds().includes(id))){
      const old=already.flags[MODULE_ID].creatureLoreChat;
      await savePrivateReview(already,{...old,status:'pending',title:source.creature.name,
        summary:[actor.name,loreLabel(loreKey),specialization].filter(Boolean).join(' · '),
        draft:old.safeText??old.text,includeError:false,edited:false,
        falseLead:old.needsReview?old.text.split('\n\n').at(-1):''});
    }
    if(!automatic){
      if(delivered(requestId,started))warn(tr('Le message narratif a déjà été transmis.', 'The narrative message has already been sent.'));
      else showPrivateReview(already);
    }
    return true;
  }
  if(delivered(requestId,started))return true;
  if(loreKey==='creature')return reviewSpecies({complete,started,offer,source,actor,item,specialization,requester,automatic});
  // The player's blindVerified flag cannot be authoritative: blind messages
  // may be entirely absent from that client's game.messages collection.
  // Check the GM-visible native roll directly, including recipient and author.
  const nativeCheck=nativeRollDiagnostics(complete,started);
  if(!nativeCheck.verified){
    if(!automatic)warn(tr('Aucune carte RMU aveugle ne correspond de façon sûre à cette demande : ', 'No blind RMU card can be securely matched to this request: ')+nativeCheck.reason);
    else console.warn(`[${MODULE_ID}] Envoi suspendu : ${nativeCheck.reason}`,{requestId,completionId:complete.id});
    return false;
  }
  const key='gm:'+started.id;
  if(inFlight.has(key))return false;
  inFlight.add(key);
  try {
    const detected=confirmedOutcome(complete,started,{automatic});
    const outcome=automatic?detected:await pickOutcome(detected?{outcome:detected}:null);
    if(!outcome){
      if(automatic)console.warn(`[${MODULE_ID}] MP non envoyé : degré RMU introuvable (ne PAS déduire du d100 seul). Cliquer « Vérifier la demande » sur la carte privée.`,{requestId,completeId:complete.id,rmuresult:flag(complete,'suggestedOutcome')});
      return false;
    }

    const creatureKey=source.creature.flags['merp-ui'].creatureLore.key;
    let variantKey='*',family=loreKey;
    if(loreKey==='racial'){
      const chosen=await pickRacialVariant(actor,creatureKey,specialization,{automatic,familyHint:source.familyHint});
      if(!chosen){
        if(automatic)console.info('[merp-ui] Racial Lore: spécialisation ambiguë; sélection MJ nécessaire.',{requestId,specialization});
        return false;
      }
      variantKey=chosen.key;family=chosen.kind;
    }
    if(loreKey==='region'&&['wolf','warg'].includes(creatureKey)){
      variantKey=await pickCreatureRegion(creatureKey,specialization,{automatic});
      if(!variantKey)return false;
    }
    const {table,results}=await getTableEntries(creatureKey,loreKey,variantKey,family);
    const found=results.filter(r=>rawLore(r).outcome===outcome);
    if(found.length!==1){
      if(automatic){console.warn(`[${MODULE_ID}] MP non envoyé : table sans résultat unique.`,{requestId,loreKey,family,variantKey,outcome,count:found.length});return false;}
      throw new Error(`${tr('Aucune entrée unique','No unique entry')}: ${family}/${variantKey}/${outcome} (${found.length}).`);
    }
    const entry=found[0],meta=rawLore(entry),narrative=await translatedLore(entry);
    const variantName=await variantDisplay(meta,variantKey);
    const summary=[actor.name,loreLabel(loreKey),specializationDisplay(loreKey,specialization),
      outcomeLabel(outcome),familyLabel(family),variantName,reliabilityLabel(meta.reliability)].filter(Boolean).join(' · ');
    const note=[narrative.gmNote,narrative.fallbackLanguage==='fr'?'Original French text.':'',
      narrative.gmNoteFallbackLanguage==='fr'?'Original French GM note.':''].filter(Boolean).join(' ');
    await makePrivateReview({requestId,playerRequestId:started.id,recipientId:requester.id,actorId:actor.id,
      title:source.creature.name,summary,note,loreKey,outcome,family,variantKey,
      text:narrative.text,reliability:meta.reliability,tableUuid:table.uuid});
    return true;
  }finally{inFlight.delete(key);}
}
// Final approval is always a separate GM action. No chat hook can send a draft.
function renderPrivateReview(data){
  const closed=data.status!=='pending';
  const state=data.status==='sent'?tr('Envoyé','Sent'):data.status==='withheld'?
    tr('Non transmis','Withheld'):tr('À valider','Awaiting approval');
  const recipient=game.users.get(data.recipientId);
  const target=recipient?.name??game.actors.get(data.actorId)?.name??'';
  const button=(action,label)=>'<button type="button" class="merp-lore-gm-reveal merp-approval-'+action+'">'+label+'</button>';
  const buttons=[];
  if(!closed){
    if(data.needsReview&&!data.edited){
      buttons.push(button('toggle',data.includeError?tr('Retirer la fausse piste','Remove false lead'):
        tr('Inclure la fausse piste','Include false lead')));
    }
    buttons.push(button('edit',tr('Modifier le texte','Edit text')),
      button('send',tr('Envoyer au joueur','Send to player')),
      button('withhold',tr('Ne pas envoyer','Do not send')));
  }
  return '<section class="merp-lore-chat-card merp-lore-review" data-merp-lore-request="'+escapeHTML(data.requestId)+'">'+
    '<header>'+tr('Meneur · ','GM · ')+escapeHTML(data.title)+' · '+state+'</header>'+
    '<p class="merp-lore-hint">'+escapeHTML(data.summary)+'</p>'+
    (data.note?'<p>'+gmNoteHTML(data.note)+'</p>':'')+
    (data.needsReview&&!closed&&!data.edited?'<p><strong>'+
      (data.includeError?tr('Fausse piste incluse','False lead included'):tr('Fausse piste écartée','False lead excluded'))+
      '</strong></p>'+(data.includeError?'':'<p class="merp-lore-hint">'+escapeHTML(data.falseLead)+'</p>'):'')+
    '<p><strong>'+tr('Message privé pour ','Private message for ')+escapeHTML(target)+'</strong></p>'+
    '<div class="merp-lore-draft">'+narrativeHTML(data.draft)+'</div>'+buttons.join('')+'</section>';
}

async function makePrivateReview(info){
  const data={...info,kind:'gm-review',status:'pending',draft:info.safeText??info.text,includeError:false,edited:false};
  const review=await ChatMessage.create({author:game.user.id,blind:true,whisper:gmIds(),speaker:neutralSpeaker(),
    content:renderPrivateReview(data),flags:loreFlags(data)});
  if(!review)throw Error(tr('Impossible de créer la carte privée du Meneur.','Could not create a private GM card.'));
  return review;
}

async function savePrivateReview(review,data){
  const saved=await review.update({content:renderPrivateReview(data),'flags.merp-ui.creatureLoreChat':data});
  if(saved===false||saved===null)throw Error(tr('Carte non enregistrée.','Card was not saved.'));
}

function showPrivateReview(review){
  const status=flag(review,'status');
  if(status==='withheld')return warn(tr('Ce récit a été retenu.','This narrative was withheld.'));
  if(status==='sent')return warn(tr('Ce récit a déjà été envoyé.','This narrative has already been sent.'));
  const row=globalThis.document?.querySelector?.('[data-message-id="'+review.id+'"]');
  row?.scrollIntoView?.({behavior:'smooth',block:'center'});
  ui.notifications.info(tr('Le récit attend votre décision sur la carte privée du Meneur.','The narrative awaits your decision on the private GM card.'));
}

async function gmReveal(review,action=null){
  if(!game.user.isGM||!gmAuthored(review)||flag(review,'kind')!=='gm-review'||
    !['send','edit','withhold','toggle'].includes(action))return;
  if(primaryActiveGM()!==game.user.id)return warn(tr('Le Meneur actif gère les validations.','The primary GM manages approvals.'));
  if(!review.blind||!review.whisper?.length||Array.from(review.whisper).some(id=>!gmIds().includes(id)))return;
  const data={...review.flags[MODULE_ID].creatureLoreChat};
  const {requestId,recipientId,playerRequestId,actorId}=data;
  const started=findMessage('player-request',requestId,m=>m.id===playerRequestId);
  if(!started||authorId(started)!==recipientId||flag(started,'actorId')!==actorId||
    flag(started,'loreKey')!==data.loreKey)throw Error(tr('Demande d’origine incohérente.','Inconsistent original request.'));
  const lock='deliver:'+started.id;
  if(inFlight.has(lock))return;
  if(data.status!=='pending'||delivered(requestId,started))return showPrivateReview(review);
  const live=()=>game.user.isGM&&primaryActiveGM()===game.user.id&&
    game.messages.get(review.id)===review&&flag(review,'status')==='pending'&&!delivered(requestId,started);
  if(!live())return;
  inFlight.add(lock);
  try{
    if(action==='withhold'){
      await savePrivateReview(review,{...data,status:'withheld'});
      return;
    }
    if(action==='toggle'){
      if(!data.needsReview||data.edited)return;
      const includeError=!data.includeError;
      await savePrivateReview(review,{...data,includeError,draft:includeError?data.text:data.safeText});
      return;
    }
    if(action==='edit'){
      const form=await foundry.applications.api.DialogV2.input({
        window:{title:tr('Relire le récit','Review narrative')},position:{width:580},
        content:'<p>'+escapeHTML(data.summary)+'</p><label for="merp-draft-'+review.id+'">'+
          tr('Texte à transmettre','Text for the player')+'</label>'+
          '<textarea required rows="14" name="draft" id="merp-draft-'+review.id+'" style="width:100%;resize:vertical;min-height:14rem">'+
          escapeHTML(data.draft)+'</textarea><p class="hint">'+
          tr('Enregistrer met à jour votre carte privée. Vous pourrez ensuite décider de l’envoi.',
             'Saving updates your private card. You can decide whether to send it afterwards.')+'</p>',
        ok:{label:tr('Enregistrer le texte','Save text')},rejectClose:false
      });
      if(!form||!live())return;
      const raw=typeof form.get==='function'?form.get('draft'):form.draft;
      const draft=typeof raw==='string'?raw.replace(/\r\n?/g,'\n').trim():'';
      if(!draft)return warn(tr('Le récit ne peut pas être vide.','The narrative cannot be empty.'));
      if(draft!==data.draft)await savePrivateReview(review,{...data,draft,edited:true});
      return;
    }
    // A private narrative is created only here, after the explicit send action.
    const recipient=game.users.get(recipientId),actor=game.actors.get(actorId);
    if(!recipient||!actor?.testUserPermission(recipient,'OWNER'))
      return warn(tr('Vérifiez les droits du destinataire sur le personnage.','Check ownership of the character.'));
    if(!live()||action!=='send'||!data.draft?.trim())return;
    const sent=await ChatMessage.create({author:game.user.id,speaker:neutralSpeaker(),
      whisper:[...new Set([...gmIds(),recipientId])],blind:false,
      content:'<div class="merp-lore-private-text">'+narrativeHTML(data.draft)+'</div>',
      flags:loreFlags({kind:'player-reveal',requestId,recipientUserId:recipientId,playerRequestId})});
    if(!sent)throw Error(tr('Message non envoyé. Le brouillon reste disponible.','Message not sent. The draft is still available.'));
    await savePrivateReview(review,{...data,status:'sent'});
  }finally{inFlight.delete(lock);}
}

// The active GM prepares one draft and waits for a decision.
function autoOnCompletedMessage(message){
  if(!game.user.isGM||game.user.id!==primaryActiveGM())return;
  if(flag(message,'kind')!=='player-roll-complete'||!message.blind)return;
  void gmReview(message,{automatic:true}).then(ok=>{
    if(!ok)console.info(`[${MODULE_ID}] Résultat ou culture indéterminé : utiliser « Vérifier la demande » sur la carte privée.`,message.id);
  }).catch(error=>fail(error,'préparation du brouillon privé'));
}
function addButtons(app,html){
  if(!game.user.isGM)return;
  const actor=app.actor??app.document;
  if(!currentCreature(actor))return;
  const element=html instanceof HTMLElement?html:html?.[0]??html?.element;
  if(!(element instanceof HTMLElement))return;
  for(const entry of element.querySelectorAll('.merp-ui-lore-entry[data-merp-ui-lore]')){
    const key=entry.dataset.merpUiLore;
    if(!LORE[key]||!actor.flags['merp-ui'].creatureLore.lore[key])continue;
    const kind=entry.dataset.merpUiLoreKind??(key==='racial'?'racial':key);
    let button=entry.querySelector('.merp-lore-propose');
    if(!button){
      button=document.createElement('button');
      button.type='button';button.className='merp-lore-propose';
      entry.append(' ',button);
    }
    const buttonLabel=tr('🎲 Proposer un jet', '🎲 Offer a roll');
    if(button.textContent!==buttonLabel)button.textContent=buttonLabel;
    if(button.dataset.merpLoreBound==='1')continue;
    button.dataset.merpLoreBound='1';button.draggable=true;
    button.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      void publishOffer(actor,key,kind==='cultural'||kind==='racial'?kind:null);
    });
    button.addEventListener('dragstart',event=>{
      event.stopPropagation();event.dataTransfer.effectAllowed='copy';
      event.dataTransfer.setData(DRAG_TYPE,JSON.stringify({
        sourceActorUuid:actor.uuid,loreKey:key,familyHint:kind==='cultural'||kind==='racial'?kind:null
      }));
    });
  }
  // Fallback for RMU Actor sheets without MERP-specific Lore rows.
  // UI-only: no changes to Actor Notes, Description, Items or RMU mechanics.
  if(!element.querySelector('.merp-ui-lore-entry[data-merp-ui-lore],.merp-ui-lore-offer-panel')){
    const active=Object.keys(LORE).filter(key=>actor.flags?.['merp-ui']?.creatureLore?.lore?.[key]);
    if(active.length){
      const panel=document.createElement('section');
      panel.className='merp-ui-lore-offer-panel';
      panel.style.cssText='padding:8px;margin:8px 0;border:1px solid var(--color-border-light-tertiary,#999);border-radius:4px';
      const heading=document.createElement('strong');
      heading.textContent=tr('MERP-UI · Connaissance des Créatures','MERP-UI · Creature Lore');
      panel.append(heading);
      for(const key of active){
        const button=document.createElement('button');
        button.type='button';button.className='merp-lore-propose';
        button.textContent='🎲 '+loreLabel(key)+tr(' · Proposer un jet', ' · Offer a roll');
        button.addEventListener('click',event=>{
          event.preventDefault();event.stopPropagation();void publishOffer(actor,key);
        });
        panel.append(' ',button);
      }
      (element.querySelector('.sheet-body,.window-content,.application-content')??element).append(panel);
    }
  }
}
function isChatDropTarget(target){return target instanceof Element && !!target.closest('#chat,#chat-log,.chat-log,.chat-form,[data-tab="chat"],[data-sidebar-tab="chat"]');}
function handleDragOver(e){if(game.user.isGM&&isChatDropTarget(e.target)&&[...(e.dataTransfer?.types??[])].includes(DRAG_TYPE)){e.preventDefault();e.dataTransfer.dropEffect='copy';}}
async function handleDrop(e){if(!game.user.isGM||!isChatDropTarget(e.target))return;
  const raw=e.dataTransfer?.getData(DRAG_TYPE);if(!raw)return;
  e.preventDefault();e.stopImmediatePropagation();
  try{const obj=JSON.parse(raw);await publishOffer(await fromUuid(obj.sourceActorUuid),obj.loreKey,obj.familyHint??null);}catch(err){fail(err,'déposer Lore');}
}
function clickedMessage(btn,kind){
  const row=btn.closest('[data-message-id]');
  let msg=row?.dataset?.messageId?game.messages.get(row.dataset.messageId):null;
  const id=btn.closest('[data-merp-lore-request]')?.getAttribute('data-merp-lore-request');
  // A single public invitation can have multiple recipients. Never fall back to
  // the first matching private card when the exact chat row cannot be resolved.
  if(!msg&&id&&kind==='public-offer')msg=findMessage(kind,id);
  return msg;
}
function onChatClick(e){
  if(!(e.target instanceof Element))return;
  const b=e.target.closest('.merp-lore-chat-roll,.merp-lore-gm-review,.merp-lore-gm-reveal');
  if(!b||!b.closest('.merp-lore-chat-card'))return;
  e.preventDefault();e.stopPropagation();
  const isOfferBtn=b.classList.contains('merp-lore-chat-roll');
  const isReviewBtn=b.classList.contains('merp-lore-gm-review');
  if(!isOfferBtn&&!game.user.isGM)return;
  const kind=isOfferBtn?'public-offer':isReviewBtn?'player-roll-complete':'gm-review';
  const msg=clickedMessage(b,kind);
  if(!msg)return warn(tr('Message d’origine introuvable. Recharge le chat.', 'Original message not found. Reload the chat.'));
  const action=['edit','send','withhold','toggle'].find(key=>b.classList.contains('merp-approval-'+key));
  const fn=isOfferBtn?playerBlindRoll:isReviewBtn?gmReview:review=>gmReveal(review,action);
  void fn(msg).catch(err=>fail(err,kind));
}
Hooks.once('init',()=>{
  for(const hook of ['renderActorSheetV2','renderActorSheet','renderApplicationV2','renderJournalSheet','renderJournalEntrySheet']){
    Hooks.on(hook,(app,html)=>attachSpeciesButton(app,html,publishOffer));
  }
  Hooks.on('renderActorSheetV2',addButtons);
  Hooks.on('renderActorSheet',addButtons);
  Hooks.on('renderApplicationV2',addButtons);
});

/**
 * Bind imported World Actors to the existing two Lore tables, never bundling
 * commercial RMU Actors. Names are exact to avoid false identification.
 */
async function enableLoreActor(actor,creatureKey){
  if(!game.user.isGM)throw new Error(tr('Seul le Meneur peut activer Creature Lore.', 'Only the GM can activate Creature Lore.'));
  if(typeof actor==='string')actor=game.actors.get(actor);
  if(!actor||actor.type!=='Creature')throw new Error(tr('Un Actor RMU Creature est requis.', 'An RMU Creature Actor is required.'));
  if(!['wolf','warg'].includes(creatureKey))throw new Error(tr('Créature Lore inconnue.', 'Unknown Lore creature.'));
  const prev=actor.flags?.['merp-ui']?.creatureLore??{};
  if(prev.key&&prev.key!==creatureKey)
    throw new Error(tr('Cette créature possède déjà une autre identité Lore.', 'This creature already has a different Lore identity.'));
  const lore=creatureKey==='wolf'
    ?{racial:true,region:true,historic:true}
    :{racial:true,region:true};
  if(prev.key===creatureKey&&Object.keys(lore).every(key=>prev.lore?.[key]))return actor;
  await actor.update({'flags.merp-ui.creatureLore':{
    ...prev,key:creatureKey,lore:{...prev.lore,...lore}
  }});
  return actor;
}
const enableWargActor=actor=>enableLoreActor(actor,'warg');
const enableWolfActor=actor=>enableLoreActor(actor,'wolf');
const namedLoreKey=actor=>{
  if(actor?.type!=='Creature')return null;
  const name=String(actor.name??'').trim();
  if(/^(?:wolves|wolf|loups?)$/i.test(name))return 'wolf';
  if(/^(?:wargs?|ouargues?)$/i.test(name))return 'warg';
  return null;
};
async function enableNamedLoreCreatures(){
  if(!game.user.isGM||game.user.id!==primaryActiveGM())return;
  for(const actor of game.actors.contents){
    const creatureKey=namedLoreKey(actor);
    if(creatureKey)await enableLoreActor(actor,creatureKey);
  }
}

Hooks.once('ready',()=>{
  document.documentElement?.classList?.add(game.user.isGM?'merp-lore-gm-client':'merp-lore-player-client');
  if(game.system?.id!=='rmu'){console.warn(`[${MODULE_ID}] RMU requis.`);return;}
  document.addEventListener('click',onChatClick,true);
  Hooks.on('createChatMessage',autoOnCompletedMessage);
  Hooks.on('createChatMessage',message=>{
    if(!game.user.isGM||!flag(message,'nativeRollToken')||!message.flags?.rmu?.maneuver)return;
    const late=game.messages.contents.find(m=>flag(m,'kind')==='player-roll-complete'&&flag(m,'loreKey')==='creature'&&flag(m,'rollToken')===flag(message,'nativeRollToken'));
    if(late)autoOnCompletedMessage(late);
  });
  // On reconnection, restore missing drafts. Pending and withheld cards are never dispatched.
  if(game.user.isGM&&game.user.id===primaryActiveGM()) {
    for(const m of game.messages.contents.filter(x=>flag(x,'kind')==='player-roll-complete')) {
      const started=game.messages.get(flag(m,'playerRequestId'));
      const sent=started&&delivered(flag(m,'requestId'),started);
      if(!sent)autoOnCompletedMessage(m);
    }
  }
  document.addEventListener('dragover',handleDragOver,true);
  document.addEventListener('drop',e=>void handleDrop(e),true);
  game.merpUiLore=Object.freeze({proposeFromActor:publishOffer,choicesForUser,activateWarg:enableWargActor,activateWolf:enableWolfActor});
  Hooks.on('createActor',actor=>{
    if(!game.user.isGM||game.user.id!==primaryActiveGM())return;
    const creatureKey=namedLoreKey(actor);
    if(creatureKey)void enableLoreActor(actor,creatureKey).catch(error=>fail(error,'liaison Creature Lore'));
  });
  void enableNamedLoreCreatures().catch(e=>fail(e,'liaison du bestiaire'));
  console.info(`[${MODULE_ID}] intégré : jet RMU aveugle, table de compendium privée, MP narratif.`);
});
