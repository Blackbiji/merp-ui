import {loreIndex} from '../scripts/merp-rmu/bestiary-index.js';
const extended=JSON.parse(readFileSync('editorial/lore/bestiary.json','utf8'));
const idToKey=new Map(Object.entries(loreIndex).map(([k,v])=>[v.id,k]));
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {speciesTier,speciesTiers} from '../scripts/merp-rmu/species-core.js';
import {specialtyFor,speciesSubject,attachSpeciesButton} from '../scripts/merp-rmu/species-offer.js';

const catalogs=Object.fromEntries(['wolf','warg'].map(k=>[k,JSON.parse(readFileSync('editorial/lore/'+k+'.json'))]));
const scenario={};
const events=new Map(),add=(k,f)=>{if(!events.has(k))events.set(k,new Set());events.get(k).add(f);};
const startup=[];
globalThis.Hooks={on:add,off:(k,f)=>events.get(k)?.delete(f),once(k,f){if(k==='ready')startup.push(f);}};
const fire=(k,...args)=>{for(const f of events.get(k)??[])f(...args);};
const gm={id:'gm',active:true,isGM:true},pc={id:'pc',active:true,isGM:false};
const collection=rows=>Object.assign(rows,{contents:rows,get(id){return this.find(r=>r.id===id);}});
const actor=(id,name)=>({id,name,type:'Character',isOwner:true,items:collection([]),
  testUserPermission:user=>user===pc,async hudDeriveExtendedData(){
    this.system={_skills:this.items.map(item=>({...item.system,_embeddedId:item.id,type:'skill'}))};
  }});
const Hero=actor('hero','Folco'),Scout=actor('scout','Tora');
const rawFlags=m=>m?.flags?.['merp-ui']?.creatureLoreChat??{};
const messages=collection([]);
const fetch=kind=>messages.filter(m=>rawFlags(m).kind===kind);
const one=kind=>fetch(kind).at(-1);
let n=0;
globalThis.foundry={utils:{randomID:len=>String(++n).padStart(len,'0')},applications:{api:{DialogV2:{
  async input({window,content}){
    if(/name=["']draft["']/.test(content)){
      scenario.editor=content;
      return scenario.edit===null?null:{draft:scenario.edit};
    }
    return window.title.startsWith('Identifier')?{...scenario.cfg}:{choice:'0'};
  },
  async confirm(){return scenario.confirm;}
}}}};
globalThis.ui={notifications:{info(){},warn(){},error(message){throw Error(message);}}};
globalThis.fromUuid=async uuid=>uuid.includes('.JournalEntry.')?{
  uuid,id:uuid.split('.').at(-1),documentName:'JournalEntry',name:'DUMMYCREATURE',
  flags:{'merp-ui':{bestiaryKey:idToKey.get(uuid.split('.').at(-1))}}}:({uuid,name:'DUMMYCREATURE',type:'Creature',flags:{'merp-ui':{
  creatureLore:{key:uuid.endsWith('d07e6c04d7ed118e')?'warg':'wolf',lore:{region:true}}
}}});
globalThis.ChatMessage={
  applyMode:data=>({...data,blind:true,whisper:['gm']}),
  async create(payload){
    const doc={...payload,id:foundry.utils.randomID(16),updateSource(data){Object.assign(this,data);},
      async update(changes){
        // Foundry applies dotted paths to the same message instance in game.messages.
        for(const [path,value] of Object.entries(changes)){
          const parts=path.split('.'),field=parts.pop();
          const target=parts.reduce((doc,key)=>doc[key]??={},this);
          target[field]=value;
        }
        return this;
      }};
    fire('preCreateChatMessage',doc,payload,{},game.user.id);
    messages.push(doc);
    fire('createChatMessage',doc);
    return doc;
  }
};
let messageMode='public',calls=0;
const Dialog={async asPromise(ctx){
  assert.equal(messageMode,'public');
  if(scenario.cancel)return null;
  return ctx.options;
}};
const original=Dialog.asPromise;
const api=async(token,derived,options)=>{
  calls++;
  assert.equal(options.asLore,true);
  const ctx={actor:options.actor,maneuverOptions:options,options:{asLore:false,isLoreCategory:true,
    maneuverType:'absolute',otherMod:scenario.manual},recalcTotal(){}};
  const choice=await Dialog.asPromise(ctx);
  if(!choice)return null;
  assert.equal(choice.otherMod,scenario.manual);
  assert.equal(messageMode,'blind');
  const rank=derived._totalRanks+derived._effectRanks;
  const html='<h2 class="rmu-primary-container__title">'+scenario.result+'</h2><p>Success</p>';
  const fields={lore:{skillRanks:rank,tier:speciesTiers[speciesTier(rank)]},maneuver:{skillName:'Creature Lore'}};
  if(scenario.spoiler)fields.spoiler={result:html};
  const card=await ChatMessage.create({author:pc.id,speaker:{actor:options.actor.id},content:scenario.spoiler?'':html,flags:{rmu:fields}});
  assert.equal(card.blind,true);
  assert.deepEqual(card.whisper,['gm']);
  assert.ok(rawFlags(card).playerRequestId);
  scenario.card=card;
  return {decision:scenario.result};
};
globalThis.game={system:{id:'rmu',api:{rmuTokenSkillAction:api}},actors:collection([Hero,Scout]),messages,
  users:collection([gm,pc]),user:gm,settings:{get:(ns,k)=>ns==='core'?messageMode:'fr',
    set:async(ns,k,v)=>{assert.equal(k,'messageMode');messageMode=v;}},
  packs:{get(name){
    assert.equal(game.user,gm);
    assert.equal(name,'merp-ui.merp-ui-lore');
    return {documentName:'RollTable',getDocument:async id=>{
      if(idToKey.has(id)) {
        const subject=idToKey.get(id),entry=loreIndex[subject];
        assert.ok(game.user.isGM);
        const fields=Object.fromEntries([entry.primary,...entry.related].map(k=>[k,extended.fields[k]]));
        return {flags:{'merp-ui':{fieldLore:{subject,scene:extended.scenes[subject],fields}}}};
      }
      const key={'7JWt3bPc6Y1caPuJ':'wolf','117558b93eeff76b':'warg'}[id];
      return {flags:{'merp-ui':{creatureLoreTable:{gmOnly:true,creatureKey:key},speciesLore:catalogs[key]}}};
    }};
  }}
};
globalThis.fixture={Dialog,api,tier:r=>({value:speciesTiers[speciesTier(r)]})};
const loader=registerHooks({resolve(url,ctx,next){return url.includes('/systems/rmu/module/')?{url,shortCircuit:true}:next(url,ctx);},load(url,ctx,next){
  if(url.includes('/systems/rmu/module/'))return {format:'module',shortCircuit:true,source:
    'export const PerformSkillOptionsDialogV2=fixture.Dialog,rmuTokenSkillAction=fixture.api,knowledgeTierForRanks=fixture.tier,countedRanks=d=>d._totalRanks+d._effectRanks;'};
  if(url.endsWith('/creature-lore.js'))return {format:'module',shortCircuit:true,
    source:readFileSync(new URL(url),'utf8')+'\nexport {publishOffer,playerBlindRoll,gmReview,gmReveal,choicesForUser,speciesDecision};'};
  return next(url,ctx);
}});
const {publishOffer,playerBlindRoll,gmReview,gmReveal,choicesForUser,speciesDecision}=await import('../scripts/merp-rmu/creature-lore.js');
test.after(()=>loader.deregister());

const skill=(who,specialization,ranks,effect=0)=>who.items.push({id:'i'+who.id,type:'skill',name:'Creature Lore',system:{
  name:'Creature Lore',specialization,hasSpecialization:true,specializations:['Wargs','Wolves','Werewolves'],_totalRanks:ranks,_effectRanks:effect}});
async function offer({subject='warg',allowName=false,spec='Wolves',ranks=21,extra=0,mode='mixed',visibility='clear',packSize=0,modifier=0,result='Échec absolu'}={}){
  game.user=gm;
  pc.character=Hero;
  messages.length=0;Hero.items.length=0;Scout.items.length=0;
  skill(Hero,spec,ranks,extra);
  Object.assign(scenario,{cfg:{mode,visibility,modifier,packSize,allowName},result,cancel:false,manual:modifier,confirm:true,spoiler:false,edit:null,editor:null});
  const m=await publishOffer({documentName:'JournalEntry',flags:{'merp-ui':{bestiaryKey:subject==='wolf'?'grey-wolf':subject}}},'creature');
  assert.doesNotMatch(JSON.stringify(m),/DUMMYCREATURE|ouargue|loup|wolves|warg|wolf|Compendium|packSize/i);
  game.user=pc;
  return m;
}
async function review(){
  game.user=gm;
  const complete=one('player-roll-complete');
  assert.ok(complete.blind);
  return gmReview(complete,{automatic:true});
}
async function pendingReview(needsReview=false){
  const count=fetch('player-reveal').length;
  assert.ok(await review());
  assert.equal(fetch('player-reveal').length,count,'The blind roll must stop at GM review');
  const card=one('gm-review');
  assert.ok(card.blind);
  assert.deepEqual(card.whisper,[gm.id]);
  const flags=rawFlags(card);
  assert.equal(flags.playerRequestId,one('player-request').id);
  assert.equal(flags.status,'pending');
  assert.equal(flags.needsReview,needsReview);
  assert.ok(flags.draft.trim());
  return card;
}
async function send(card){
  const count=fetch('player-reveal').length;
  await gmReveal(card,'send');
  assert.equal(rawFlags(card).status,'sent');
  assert.equal(fetch('player-reveal').length,count+1);
  const reveal=one('player-reveal');
  assert.equal(reveal.blind,false);
  assert.deepEqual(reveal.whisper,[gm.id,pc.id]);
  assert.equal(rawFlags(reveal).playerRequestId,rawFlags(card).playerRequestId);
  assert.doesNotMatch(JSON.stringify(reveal),/DUMMYCREATURE|needsReview|safeText|packSize|draft|gm-review|outcome|Compendium/i);
  return reveal;
}

test('Both journal entries and the grey wolf use the right pilot. No related species leakage',()=>{
  assert.equal(speciesSubject({documentName:'JournalEntry',id:'ec5dc220caeaa71e'}),'warg');
  assert.equal(speciesSubject({documentName:'JournalEntryPage',parent:{documentName:'JournalEntry',id:'e1b4b7102b24fda5'}}),'wolf');
  assert.equal(speciesSubject({type:'Creature',id:'bd4a290276c0562f'}),'wolf');
  assert.equal(speciesSubject({type:'Creature',name:'Wolfhound'}),undefined);
  assert.equal(specialtyFor('Loups-garous','wolf'),'other');
  assert.equal(specialtyFor('Wargs (MERP/ICE classification)','wolf'),'wargs');
  assert.equal(specialtyFor('Carnivores — général','wolf'),'general');
  assert.equal(specialtyFor('Meat-Eaters','warg'),'other');
  assert.equal(specialtyFor('Undead Beings','warg'),'general');
  const btn={dataset:{},style:{},addEventListener(){}};
  let inserted;
  const heading={closest:()=>null,after(b){inserted=b;}};
  const entry={querySelector:s=>s.includes('.journal-header')?heading:null};
  const root={ownerDocument:{createElement:()=>btn},querySelector:s=>s==='.journal-entry-content'?entry:s==='[data-merp-species]'?inserted:null};
  const app={document:{documentName:'JournalEntry',id:'ec5dc220caeaa71e'},element:root};
  game.user=pc;attachSpeciesButton(app,null);assert.equal(inserted,undefined);
  game.user=gm;attachSpeciesButton(app,null);assert.equal(inserted,btn);
});
test('Use the native RMU V14 heading, even when redacted, ignoring body text',()=>{
  for(const [name,outcome] of Object.entries({'Échec absolu':'absoluteFailure','Échec':'failure','Succès Partiel':'partialSuccess',
    'Succès':'success','Succès Absolu':'absoluteSuccess','Partial Success':'partialSuccess','Absolute Success':'absoluteSuccess','Failure':'failure'})){
    assert.equal(speciesDecision({content:'<h2 class="rmu-primary-container__title">'+name+'</h2>Absolute failure'}),outcome);
  }
  assert.equal(speciesDecision({content:'Success'}),null);
});
test('Cancel releases the request. The GM verifies a secret Sage card, even when the roll fails',async()=>{
  const m=await offer({ranks:20,extra:1});
  skill(Scout,'',45);
  assert.equal(choicesForUser('creature').length,1);
  scenario.cancel=true;
  await playerBlindRoll(m);
  assert.equal(fetch('player-request').length,0);
  assert.equal(Dialog.asPromise,original);
  scenario.cancel=false;
  await playerBlindRoll(m);await playerBlindRoll(m);
  assert.equal(fetch('player-request').length,1);
  assert.equal(messageMode,'public');assert.equal(Dialog.asPromise,original);
  const card=await pendingReview();
  // Both the GM reconnect pass and a manual request revisit must be idempotent.
  assert.ok(await review());
  await gmReview(one('player-roll-complete'));
  await gmReveal(card);
  assert.equal(fetch('gm-review').length,1);
  assert.equal(fetch('player-reveal').length,0);
  const reveal=await send(card);
  assert.ok(reveal.content.includes(catalogs.warg.identification.fr));
  assert.ok(reveal.content.includes(catalogs.wolf.knowledge[4].fr));
  assert.doesNotMatch(JSON.stringify(reveal),/absoluteFailure|tier|Compendium|Wargs|rmu-primary|Sage|\.k5/);
});
test('The modifier is entered once, no new ranks, sound clues only in pitch darkness',async()=>{
  const m=await offer({visibility:'obscured',modifier:-40,result:'Succès Partiel'});
  assert.match(m.content,/−40/);scenario.spoiler=true;
  scenario.manual=-35;scenario.confirm=false;
  await playerBlindRoll(m);
  assert.equal(fetch('player-request').length,0);
  scenario.confirm=true;
  await playerBlindRoll(m);
  assert.equal(rawFlags(one('player-request')).manual,-35);
  const card=await pendingReview();
  const text=(await send(card)).content;
  assert.doesNotMatch(text,/Ouargue/i);
  assert.ok(text.includes(catalogs.warg.obscured[0].fr));
  assert.ok(text.includes(catalogs.wolf.knowledge[4].fr));
});
test('A false lead is opt-in and reversible. Simultaneous sends produce one response',async()=>{
  for(const include of [false,true]){
    const m=await offer({subject:'wolf',ranks:3});
    await playerBlindRoll(m);
    const card=await pendingReview(true);
    const safe=rawFlags(card).draft;
    assert.equal(safe,catalogs.wolf.knowledge[0].fr);
    await gmReveal(card);
    await gmReveal(card,'toggle');
    assert.ok(rawFlags(card).draft.includes(catalogs.wolf.error.fr));
    assert.ok(rawFlags(card).draft.includes(safe));
    if(!include){
      await gmReveal(card,'toggle');
      assert.equal(rawFlags(card).draft,safe);
    }
    assert.equal(rawFlags(card).status,'pending');
    assert.equal(fetch('player-reveal').length,0);
    await Promise.all([gmReveal(card,'send'),gmReveal(card,'send')]);
    assert.equal(rawFlags(card).status,'sent');
    await gmReveal(card,'send');
    await review();
    assert.equal(fetch('player-reveal').length,1);
    assert.equal(one('player-reveal').content.includes(catalogs.wolf.error.fr),include);
  }
});
test('An edited draft stays private until sent. Closing the editor preserves plain text',async()=>{
  await playerBlindRoll(await offer({result:'Succès'}));
  const card=await pendingReview();
  const originalDraft=rawFlags(card).draft;
  scenario.edit='Une silhouette <immobile> & deux autres.\n\nVous attendez.';
  await gmReveal(card,'edit');
  assert.match(scenario.editor,/<textarea\b[^>]*name=["']draft["']/i);
  assert.equal(rawFlags(card).draft,scenario.edit);
  assert.equal(rawFlags(card).status,'pending');
  assert.match(card.content,/&lt;immobile&gt; &amp; deux autres/);
  assert.doesNotMatch(card.content,/<immobile>/);
  const edited=rawFlags(card).draft;
  const preview=card.content;
  scenario.edit=null;
  await gmReveal(card,'edit');
  assert.match(scenario.editor,/&lt;immobile&gt; &amp; deux autres/);
  assert.doesNotMatch(scenario.editor,/<immobile>/);
  assert.equal(card.content,preview);
  await review();
  await gmReview(one('player-roll-complete'));
  assert.equal(rawFlags(card).draft,edited);
  assert.equal(fetch('player-reveal').length,0);
  const reveal=await send(card);
  assert.match(reveal.content,/&lt;immobile&gt; &amp; deux autres/);
  assert.match(reveal.content,/Vous attendez\./);
  assert.doesNotMatch(reveal.content,/<immobile>|<textarea|<button/);
  for(const paragraph of originalDraft.split('\n\n'))assert.ok(!reveal.content.includes(paragraph));
});
test('Withholding is final, including across GM reconnection and a manual review',async()=>{
  await playerBlindRoll(await offer({subject:'wolf',ranks:2}));
  const card=await pendingReview(true);
  await gmReveal(card,'withhold');
  assert.equal(rawFlags(card).status,'withheld');
  await review();
  await gmReview(one('player-roll-complete'));
  scenario.edit='This must not replace a withheld draft.';
  for(const action of ['edit','toggle','send'])await gmReveal(card,action);
  assert.equal(scenario.editor,null);
  assert.equal(rawFlags(card).status,'withheld');
  assert.equal(fetch('gm-review').length,1);
  assert.equal(fetch('player-reveal').length,0);
});
test('Players and player-authored cards cannot approve, change or withhold a GM draft',async()=>{
  await playerBlindRoll(await offer({subject:'wolf',ranks:3}));
  const card=await pendingReview(true);
  const before=structuredClone(rawFlags(card));
  scenario.edit='An unauthorised edit.';
  for(const [viewer,author] of [[pc,gm],[gm,pc]]){
    game.user=viewer;
    card.author=author.id;
    for(const action of ['send','toggle','edit','withhold'])await gmReveal(card,action);
    assert.deepEqual(rawFlags(card),before);
  }
  assert.equal(scenario.editor,null);
  assert.equal(fetch('player-reveal').length,0);
});
test('Sending requires a live GM-only card and current ownership of the character',async()=>{
  await playerBlindRoll(await offer({result:'Succès'}));
  const card=await pendingReview();
  await gmReveal({...card},'send');
  card.blind=false;
  await gmReveal(card,'send');
  card.blind=true;
  card.whisper=[gm.id,pc.id];
  await gmReveal(card,'send');
  card.whisper=[gm.id];
  const originalPermission=Hero.testUserPermission;
  try{
    Hero.testUserPermission=()=>false;
    await gmReveal(card,'send');
  }finally{Hero.testUserPermission=originalPermission;}
  assert.equal(fetch('player-reveal').length,0);
  assert.equal(rawFlags(card).status,'pending');
  await send(card);
});
test('A blank edit is ignored and a stale false-lead toggle cannot replace a GM revision',async()=>{
  await playerBlindRoll(await offer({subject:'wolf',ranks:1}));
  const card=await pendingReview(true);
  const safe=rawFlags(card).draft;
  scenario.edit=' \r\n ';
  await gmReveal(card,'edit');
  assert.equal(rawFlags(card).draft,safe);
  scenario.edit='La bête reste immobile.';
  await Promise.all([gmReveal(card,'edit'),gmReveal(card,'send')]);
  await gmReveal(card,'toggle');
  assert.equal(rawFlags(card).draft,scenario.edit);
  assert.equal(fetch('player-reveal').length,0);
  const reveal=await send(card);
  assert.ok(reveal.content.includes(scenario.edit));
  assert.ok(!reveal.content.includes(catalogs.wolf.error.fr));
});
test('A Wolf Sage counts two wolves and one Warg by daylight, even on a failed roll',async()=>{
  const m=await offer({subject:'warg',spec:'Wolves',ranks:21,visibility:'clear',packSize:3,result:'Échec'});
  assert.equal(rawFlags(one('private-reference')).species.packSize,3);
  await playerBlindRoll(m);
  const card=await pendingReview();
  assert.match(rawFlags(card).draft,/Deux loups et un Ouargue\./);
  const reveal=await send(card);
  assert.match(reveal.content,/Deux loups et un Ouargue\./);
  for(const k of catalogs.wolf.knowledge)assert.ok(reveal.content.includes(k.fr));
  for(const k of catalogs.warg.knowledge)assert.ok(!reveal.content.includes(k.fr));
});
test('Recognition by sound never discloses the GM’s pack size',async()=>{
  await playerBlindRoll(await offer({visibility:'obscured',packSize:3,result:'Succès'}));
  const card=await pendingReview();
  const reveal=await send(card);
  assert.ok(reveal.content.includes(catalogs.warg.obscured[1].fr));
  assert.ok(reveal.content.includes(catalogs.warg.identification.fr));
  assert.doesNotMatch(reveal.content,/Deux loups et un Ouargue/i);
});
test('No result on a public, mismatched or inconsistent native card',async()=>{
  const m=await offer({result:'Succès'});
  await playerBlindRoll(m);
  const card=scenario.card;
  card.blind=false;assert.equal(await review(),false);
  card.blind=true;card.speaker.actor='other';assert.equal(await review(),false);
  card.speaker.actor='hero';card.flags.rmu.lore.tier='Student';assert.equal(await review(),false);
  assert.equal(fetch('gm-review').length,0);
  assert.equal(fetch('player-reveal').length,0);
});
test('Tiers-only reads prepared ranks without a roll and allows two PCs owned by the same player',async()=>{
  const before=calls;
  const m=await offer({subject:'wolf',mode:'tiers',ranks:20,extra:1});
  await playerBlindRoll(m);
  const first=await pendingReview();
  assert.equal(rawFlags(first).actorId,Hero.id);
  assert.ok((await send(first)).content.includes(catalogs.wolf.identification.fr));
  game.user=pc;skill(Scout,'Wargs',6);game.user.character=Scout;
  await playerBlindRoll(m);
  const second=await pendingReview();
  assert.equal(rawFlags(second).actorId,Scout.id);
  assert.ok((await send(second)).content.includes(catalogs.warg.knowledge[1].fr));
  assert.equal(fetch('player-reveal').length,2);
  assert.equal(calls,before);
});
test('The legacy Wolf historic table also waits for approval and preserves its private note',async()=>{
  const existingPacks=game.packs;
  const fr={text:'Les bergers se souviennent encore de cet hiver.',gmNote:'Note du Meneur uniquement'};
  const table={id:'old',uuid:'Compendium.old',flags:{'merp-ui':{creatureLoreTable:{creatureKey:'wolf',loreKey:'all'}}},
    results:[{flags:{'merp-ui':{creatureLoreEntry:{creatureKey:'wolf',loreKey:'historic',loreKind:'historic',
      outcome:'success',reliability:'exact',localizations:{fr}}}}}]};
  await playerBlindRoll(await offer({subject:'wolf',result:'Succès'}));
  for (const msg of messages)if(rawFlags(msg).loreKey)rawFlags(msg).loreKey='historic';
  const item=Hero.items[0];
  item.name=item.system.name='Historic Lore';
  game.packs={get:()=>({documentName:'RollTable',getDocuments:async()=>[table],getDocument:async()=>table})};
  try{
    assert.ok(await review());
    const card=one('gm-review');
    assert.equal(rawFlags(card).draft,fr.text);
    assert.ok(card.content.includes(fr.gmNote));
    assert.equal(fetch('player-reveal').length,0);
    await gmReview(one('player-roll-complete'));
    assert.equal(fetch('player-reveal').length,0);
    const reveal=await send(card);
    assert.ok(reveal.content.includes(fr.text));
    assert.ok(!JSON.stringify(reveal).includes(fr.gmNote));
  }finally{game.packs=existingPacks;}
});
test('New bestiary offers never disclose the subject and only send an approved, filtered account',async()=>{
  for(const [subject,spec,allowName,visibility,expected] of [
    ['smaug','Fire-drakes',false,'clear','fire-drake'],
    ['smaug','Dragons de feu',true,'clear','smaug'],
    ['elros-falcon','Birds of Prey',false,'clear','great-falcon-ardor'],
    ['nine-murazor','Nazgûl',true,'obscured','nazgul'],
    ['troll','Trolls',false,'clear','troll'],
    ['black-demon','Demons',false,'clear','black-demon']
  ]) {
    const m=await offer({subject,spec,allowName,visibility,result:'Succès Absolu',ranks:3});
    assert.ok(!JSON.stringify(m).includes(subject));
    assert.ok(!JSON.stringify(m).includes(loreIndex[subject].id));
    assert.ok(!JSON.stringify(m).includes('allowName'));
    await playerBlindRoll(m);
    const card=await pendingReview();
    const text=rawFlags(card).draft;
    assert.ok(text.includes(extended.scenes[expected].id[0]));
    assert.ok(text.includes(extended.scenes[expected].f[0]));
    if(subject!==expected)assert.ok(!text.includes(extended.scenes[subject].f[0]));
    const sent=await send(card);
    assert.ok(sent.content.includes(extended.scenes[expected].id[0]));
    assert.equal(fetch('player-reveal').length,1);
  }
  await playerBlindRoll(await offer({subject:'gothmog',spec:'Balrogs',ranks:2}));
  const card=await pendingReview(true);
  assert.ok(!rawFlags(card).draft.includes(extended.fields.Balrogs[5][0]));
  await gmReveal(card,'withhold');
  await gmReveal(card,'send');
  assert.equal(fetch('player-reveal').length,0);
});
test('Players get the approved instructions for modified, unmodified and no-roll checks',async()=>{
  for(const delta of [0,-40,15]){
    const message=await offer({modifier:delta});
    const text=message.content.replace(/<[^>]+>/g,'');
    assert.match(text,/Faites appel à votre Connaissance des Bêtes et des Créatures/);
    assert.match(text,/100 %.*50 %.*25 %/);
    assert.equal(text.match(/Autre Modificateur/g).length,1);
    assert.match(text,delta<0?/malus de −40/:delta>0?/bonus de \+15/:/Ajoutez ce bonus au modificateur/);
    assert.doesNotMatch(text,/(?<!\p{L})(?:tu|tes|te|toi)(?!\p{L})/iu);
  }
  const offerOnly=await offer({mode:'tiers',visibility:'obscured',modifier:-40});
  assert.equal(rawFlags(offerOnly).modifier,0);
  assert.match(offerOnly.content,/Consulter mes connaissances/);
  assert.doesNotMatch(offerOnly.content,/Modificateur|%|jet secret|−40|[Oo]uargue/);
  await playerBlindRoll(offerOnly);
  const review=await pendingReview();
  assert.ok(rawFlags(review).draft.includes(catalogs.wolf.knowledge[4].fr));
  assert.ok(!rawFlags(review).draft.includes(catalogs.warg.identification.fr));
});
test('The GM ready hook recovers an unattended roll as a private draft, never a whisper to the player',async()=>{
  await playerBlindRoll(await offer({mode:'roll',result:'Succès'}));
  assert.equal(fetch('gm-review').length,0);
  game.user=gm;
  // The Lore module registers its own ready callback after its localisation dependency.
  globalThis.document={addEventListener(){}};
  try{
    startup.at(-1)();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(fetch('gm-review').length,1);
    const card=one('gm-review');
    assert.deepEqual(card.whisper,[gm.id]);
    assert.equal(rawFlags(card).status,'pending');
    assert.ok(rawFlags(card).draft.includes(catalogs.warg.identification.fr));
    assert.equal(fetch('player-reveal').length,0);
  }finally{delete globalThis.document;}
});
