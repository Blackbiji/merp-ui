import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {loreIndex} from '../scripts/merp-rmu/bestiary-index.js';
import {attachSpeciesButton, prepareSpeciesOffer, speciesSubject} from '../scripts/merp-rmu/species-offer.js';

const read=name=>JSON.parse(readFileSync(new URL('../editorial/'+name,import.meta.url),'utf8'));
const journalPack='Compendium.merp-ui.merp-ui-bestiary.JournalEntry.';
const actorPack='Compendium.merp-ui.merp-ui-creatures.Actor.';
const pilot={wolf:actorPack+'c3dc7a6cd951aeb7',warg:actorPack+'d07e6c04d7ed118e'};
const journal=key=>({documentName:'JournalEntry',flags:{'merp-ui':{bestiaryKey:key}}});
const page=parent=>({documentName:'JournalEntryPage',parent});
const cfg={mode:'mixed',visibility:'clear',modifier:-10};
let language='fr',form,reply;
globalThis.Hooks={once(){},on(){}};
globalThis.game={system:{id:'rmu'},user:{isGM:true},settings:{get:()=>language}};
globalThis.foundry={applications:{api:{DialogV2:{input:async options=>{form=options;return reply;}}}}};

test('Each journal, copied page and Actor variant points at the same private canonical source',async()=>{
  const subjects=new Map();
  reply=cfg;
  for(const file of readdirSync(new URL('../editorial/bestiary/',import.meta.url)).filter(file=>file.endsWith('.json'))){
    for(const [record,data] of Object.entries(read('bestiary/'+file))){
      if(!record.startsWith('!journal!'))continue;
      const key=data.flags['merp-ui'].bestiaryKey;
      const original={documentName:'JournalEntry',id:data._id};
      if(key==='guide'){
        assert.equal(speciesSubject(original),undefined);
        continue;
      }
      const expected=key==='grey-wolf'?'wolf':key;
      assert.equal(speciesSubject(original),expected,key);
      assert.equal(speciesSubject(page(journal(key))),expected,key);
      subjects.set(journalPack+data._id,expected);
    }
  }
  assert.equal(subjects.size,283);
  let count=0;
  for(const [record,actor] of Object.entries(read('creatures.json'))){
    if(!record.startsWith('!actors!'))continue;
    const uuid=actor.flags['merp-ui'].journalUuid;
    const key=subjects.get(uuid);
    assert.ok(key,actor.name);
    // World imports have fresh document IDs and may have custom names.
    const copy={id:'imported',name:'Unidentified',type:actor.type,flags:{'merp-ui':{journalUuid:uuid}}};
    assert.equal(speciesSubject(copy),key);
    assert.deepEqual(await prepareSpeciesOffer(actor),{
      sourceActorUuid:pilot[key]??uuid,creatureKey:key,species:{...cfg,packSize:0,allowName:false}
    },actor.name);
    assert.equal(form.content.includes('name="allowName"'),Boolean(loreIndex[key]?.named),key);
    assert.equal(form.content.includes('name="packSize"'),key==='warg',key);
    count++;
  }
  assert.equal(count,298);
});

test('Only a named individual allows explicit consent to disclose its name',async()=>{
  for(language of ['fr','en']){
    const doc=page(journal('huan'));
    reply=new Map(Object.entries({...cfg,visibility:'obscured',allowName:'on',packSize:3}));
    const result=await prepareSpeciesOffer(doc);
    assert.deepEqual(result.species,{...cfg,visibility:'obscured',allowName:true,packSize:0});
    assert.match(form.content,/type="checkbox" name="allowName"/);
    assert.doesNotMatch(form.content,/\bchecked\b|packSize/);
    assert.match(form.content,language==='fr'?/révélation du nom/:/name to be revealed/);
    assert.equal((await prepareSpeciesOffer(journal('black-bear'))).species.allowName,false);
    reply={...cfg,mode:'tiers',allowName:'false'};
    assert.equal((await prepareSpeciesOffer(doc)).species.allowName,false);
    assert.equal((await prepareSpeciesOffer(doc)).species.modifier,0);
    reply=null;
    assert.equal(await prepareSpeciesOffer(doc),null);
  }
});

test('The GM button resolves a drag to the journal and leaves approval to the dialogue',()=>{
  const doc=page(journal('huan'));
  const listeners={};
  let inserted,clicked,dragged;
  const button={dataset:{},style:{},addEventListener:(type,fn)=>{listeners[type]=fn;}};
  const pageBody={before:b=>{inserted=b;}};
  const root={ownerDocument:{createElement:()=>button},querySelector:s=>s.startsWith('.journal-page-content')?pageBody:s==='[data-merp-species]'?inserted:null};
  const app={document:doc,element:root};
  const publish=(...args)=>{clicked=args;};
  game.user.isGM=false;
  attachSpeciesButton(app,null,publish);
  assert.equal(inserted,undefined);
  game.user.isGM=true;
  attachSpeciesButton(app,null,publish);
  assert.equal(inserted,button);
  listeners.dragstart({stopPropagation(){},dataTransfer:{setData:(type,data)=>{
    assert.equal(type,'application/x-merp-ui-lore');
    dragged=JSON.parse(data);
  }}});
  assert.deepEqual(dragged,{sourceActorUuid:journalPack+loreIndex.huan.id,loreKey:'creature'});
  assert.equal(clicked,undefined);
  listeners.click({preventDefault(){},stopPropagation(){}});
  assert.deepEqual(clicked,[doc,'creature']);
});

test('Other packs and unrecognised entries do not acquire an identification offer',()=>{
  const unrelated='Compendium.other.bestiary.JournalEntry.'+loreIndex.huan.id;
  assert.equal(speciesSubject({type:'Creature',name:'Huan',flags:{'merp-ui':{journalUuid:unrelated}}}),undefined);
  for(const key of ['guide','toString','__proto__','unknown'])assert.equal(speciesSubject(journal(key)),undefined);
});

test('Every primary field has an English RMU leaf and a French display name',async()=>{
  const {loreSpecializationLabel,patchContext}=await import('../scripts/merp-rmu/lore-selectors.js');
  const skill='Creature Lore';
  const data=patchContext({},{_selectedSkill:{name:skill}});
  for(const key of new Set(Object.values(loreIndex).map(row=>row.primary))){
    assert.ok(data._options.includes(key),key);
    assert.ok(loreSpecializationLabel(skill,key,'fr'),key);
  }
  const fields={Bears:'Ours',Cats:'Félins',Foxes:'Renards',Hounds:'Chiens','Birds of Prey':'Rapaces'};
  for(const [key,fr] of Object.entries(fields)){
    assert.equal(loreSpecializationLabel(skill,key,'fr'),fr);
    assert.equal(loreSpecializationLabel(skill,fr,'en'),key);
  }
});

test('One identification button in the RMU action bar, next to Rest, without editing the window title',()=>{
  let inserted=null, count=0;
  const source={type:'Creature',flags:{'merp-ui':{journalUuid:journalPack+loreIndex.smaug.id}}};
  const actionBar={querySelector:s=>s==='.rmu-click-rest'?{before(b){inserted=b;count++;}}:null};
  const app={actor:source,element:{ownerDocument:{createElement:()=>({dataset:{},addEventListener(){}})},
    querySelector(s){
      assert.ok(!s.includes('.window-header'));
      if(s==='[data-merp-species]')return inserted;
      if(s.startsWith('.rmu-action-bar'))return actionBar;
      return null;
    }}};
  game.user.isGM=true;language='fr';
  attachSpeciesButton(app,null,()=>{});
  attachSpeciesButton(app,null,()=>{});
  assert.equal(count,1);
  assert.equal(inserted.textContent,'Identifier · Connaissance');
  assert.equal(inserted.draggable,true);
  language='en';attachSpeciesButton(app,null,()=>{});
  assert.equal(count,1);
  assert.equal(inserted.textContent,'Identify · Lore');
  assert.equal(inserted.type,'button');
  assert.match(inserted.className,/merp-lore-actor/);
});

test('The GM control stays above the pages, also in a journal without a header',()=>{
  const doc=journal('huan');
  let inserted;
  const pages={before:b=>{inserted=b;}};
  const root={ownerDocument:{createElement:()=>({dataset:{},addEventListener(){}})},querySelector:s=>s==='.journal-entry-pages'?pages:null};
  game.user.isGM=true;
  attachSpeciesButton({document:doc,element:root},null,()=>{});
  assert.match(inserted.className,/merp-lore-journal/);
  assert.ok(inserted.draggable);
});

test('Localised GM dialogue adapts modifiers and guidance to mode and lighting without publishing',async t=>{
  const previous=globalThis.fromUuid;
  t.after(()=>{globalThis.fromUuid=previous});
  let opened=0;
  globalThis.fromUuid=async uuid=>{
    assert.equal(uuid,'Compendium.merp-ui.merp-rmu-rules.JournalEntry.MerpSkillChecks2');
    return {sheet:{async render({force}){assert.ok(force);opened++;}}};
  };
  game.user.isGM=true;
  for(language of ['fr','en']){
    reply=null;
    await prepareSpeciesOffer(journal('warg'));
    const fr=language==='fr';
    const labels=fr?['Mixte · degré de savoir et observation','Degrés de connaissance seulement · sans jet','Observation seule (avec jet)','Modificateur(s)']:
      ['Mixed · knowledge tier and observation','Knowledge tiers only · no roll','Observation only (with a roll)','Modifier(s)'];
    assert.ok(labels.every(l=>form.content.includes(l)));
    assert.ok(form.content.includes(fr?'il lui est impossible d’identifier la créature':'cannot identify the creature'));
    assert.doesNotMatch(form.content,/Modificateur demandé|Requested modifier|Jet seul|Roll only/);
    const control=value=>({value,addEventListener(type,cb){assert.equal(this[type],undefined);this[type]=cb;}});
    const mode=control('mixed'), light=control('clear'), mod=control('-40'), row={},guide=control('');
    const hints=Array.from(form.content.matchAll(/data-lore-hint="(\w+)"/g),m=>({dataset:{loreHint:m[1]}}));
    const visible=()=>hints.filter(h=>!h.hidden).map(h=>h.dataset.loreHint);
    const parts={'[name="mode"]':mode,'[name="visibility"]':light,'[name="modifier"]':mod,
      '[data-lore-modifier]':row,'[data-lore-guide]':guide};
    const panel={dataset:{},querySelector:s=>parts[s],querySelectorAll:s=>s==='[data-lore-hint]'?hints:[]};
    const dialog={element:{querySelector:s=>s==='.merp-lore-setup'?panel:null}};
    form.render({},dialog);
    form.render({},dialog);
    assert.deepEqual(visible(),['sight','darkness','impossible']);
    assert.ok(!row.hidden&&!mod.disabled);
    mode.value='tiers';mode.change();
    assert.ok(row.hidden&&mod.disabled);
    assert.deepEqual(visible(),['tiers','sight']);
    light.value='obscured';light.change();
    assert.deepEqual(visible(),['tiers','impossible']);
    mode.value='roll';mode.change();
    assert.deepEqual(visible(),['roll','darkness']);
    assert.ok(!row.hidden&&!mod.disabled);
    assert.equal(mod.value,'-40');
    light.value='clear';light.change();
    assert.deepEqual(visible(),['roll']);
    await guide.click({preventDefault(){},stopPropagation(){}});
  }
  assert.equal(opened,2);
});
