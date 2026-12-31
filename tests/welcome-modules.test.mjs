import test from 'node:test';
import assert from 'node:assert/strict';
import {maybePostWelcomeChat, repostWelcomeChatMessage} from '../scripts/merp-rmu/welcome-chat.js';
import {readFileSync} from 'node:fs';
const guide=JSON.parse(readFileSync(new URL('../editorial/modules.json',import.meta.url)));
for (const lang of ['fr','en']) test('First-run module guide '+lang,async ()=>{
 const title=lang==='fr'?'Les modules Foundry':'Foundry Modules';
 assert.equal(guide[lang].name,title);
 assert(guide[lang].pages[0].text.content.includes('<h1>'+title+'</h1>'));
 let posted=false,windows=0,messages=0,opened=false,click;
 globalThis.HTMLElement=class{ dataset={};addEventListener(k,f){click=f} };
 globalThis.foundry={applications:{api:{DialogV2:class{
   constructor(options){assert(options.content.includes(title));this.element=new HTMLElement()}
   render(){this.rendered=true;windows++}
   close(){this.rendered=false}
 }}}};
 globalThis.game={system:{id:'rmu'},user:{isGM:false,id:'one'},users:{activeGM:{id:'two'}},
   settings:{get:(m,k)=>k==='contentLanguage'?lang:posted,set:(m,k,v)=>{assert.equal(k,'welcomeChatPosted');posted=v}},
   packs:{get:k=>{assert.equal(k,'merp-ui.merp-rmu-rules');return {getDocument:id=>{assert.equal(id,'MerpModules0231x');return {sheet:{render:()=>{opened=true}}}}}}}};
 globalThis.ChatMessage={create:m=>{messages++;assert(m.content.includes('show-modules-guide'));return {id:'card'}}};
 await maybePostWelcomeChat();game.user.isGM=true;await maybePostWelcomeChat();assert.equal(messages,0);
 game.users.activeGM.id='one';await maybePostWelcomeChat();assert.equal(windows,1);
 await click({target:{closest:()=>({dataset:{merpUiAction:'show-modules-guide'}})},preventDefault(){}});
 assert(opened);assert(posted);await maybePostWelcomeChat();assert.equal(messages,1);
 await repostWelcomeChatMessage({language:lang});assert.equal(windows,1);assert.equal(messages,2);
});
test('Rules journal changes language without touching other entries',async()=>{
 const {localizeCompendiumPack}=await import('../scripts/merp-rmu/compendium-content.js');
 globalThis.foundry={utils:{deepClone:structuredClone}};
 const id='MerpModules0231x', flags={'merp-ui':{compendiumLocalizations:guide}};
 const state={_id:id,flags,name:guide.fr.name,pages:[{_id:'MerpModGuide0231',type:'text',...structuredClone(guide.fr.pages[0])}]};
 const doc={id,toObject:()=>structuredClone(state),update:patch=>Object.assign(state,patch)};
 const pack={locked:true,configure({locked}){this.locked=locked},documentName:'JournalEntry',getIndex:()=>[{_id:'other',flags},state],getDocument:k=>{assert.equal(k,id);return doc}};
 globalThis.JournalEntryPage={updateDocuments:([p])=>{state.pages[0].text.content=p['text.content'];state.pages[0].name=p.name}};
 for(const lang of ['en','fr']){
  await localizeCompendiumPack(pack,lang,id);
  assert.equal(state.name,guide[lang].name);assert.equal(state.pages[0].text.content,guide[lang].pages[0].text.content);assert(pack.locked);
  assert.equal((await localizeCompendiumPack(pack,lang,id)).updated,0);
 }
});
