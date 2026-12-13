import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { COIN_PACK, planCoinLocaleUpdate, localizeCoinCompendium, registerCoinLocalizationHooks } from '../scripts/merp-rmu/coin-compendium-localization.js';

// Snapshot of the native 2.2.1 source identities and canonical EN text.
const rows = [
 ['Bjop5DcjJ8Jy6wxM','mithril','mp',100,'Mithril Piece','Pièce de mithril','A mithril coin, rare and seldom seen outside great treasuries.'],
 ['jrATP5Dz0ft5g96a','gold','gp',10,'Gold Piece','Pièce d’or','A gold coin. Its worth rests chiefly on the gold it holds, its weight and its purity; a familiar mint mark eases trade, while a foreign one may need to be examined.'],
 ['XMuqFC4BrGixewxs','silver','sp',1,'Silver Piece','Pièce d’argent','A silver coin, the common measure of prices. Rohirrim markets deal particularly in silver.'],
 ['DKOpvWC1OOnysrSs','bronze','bp',.1,'Bronze Piece','Pièce de bronze','A bronze coin for everyday purchases in towns and at fairs.'],
 ['emcL7Ldvvwz3XEIc','copper','cp',.01,'Copper Piece','Pièce de cuivre','A copper coin for small purchases.'],
 ['UyZp5WuJKHYThL4v','tin','tp',.001,'Tin Piece','Pièce d’étain','A tin coin, the smallest coin in use.']
];
const canonical = rows.map(([id,key,stackType,exchange,name,fr,text]) => ({_id:id,type:'coin',name,system:{stackType,exchange,quantity:1,weight:.25,weightUnit:'oz',stackable:true,itemSize:'Medium',description:`<p>${text}</p>`},flags:{'merp-ui':{key:`coin-${key}`,collection:'merp-rmu-coins'}}}));
function makePack({locked=true, documents=canonical, fail=false}={}) {
 const writes=[], locks=[];
 const source = structuredClone(documents);
 const docs = new Map(source.map(d=>[d._id,{toObject:()=>structuredClone(d), async update(patch,options){
  assert.equal(pack.locked,false);
  assert.equal(options.merpUiCompendiumPackMaintenance,true);
  if(fail) throw Error('test failure');
  writes.push({_id:d._id,patch});
  for(const [key,value] of Object.entries(patch)){assert.ok(['name','system.description'].includes(key));if(key==='name')d.name=value;else d.system.description=value;}
 }}]));
 const pack={collection:COIN_PACK,locked, async getDocument(id){return docs.get(id);}, async configure({locked}){locks.push(locked);this.locked=locked;}};
 return {pack,source,writes,locks};
}

test('all six canonical FR names and descriptions; no change to mechanics or identity; reversible',async()=>{
 const {pack,source,writes,locks}=makePack();
 const before=structuredClone(source);
 const result=await localizeCoinCompendium(pack,'fr');
 assert.equal(result.scanned,6);assert.equal(result.updated,6);assert.deepEqual(result.missing,[]);assert.deepEqual(result.mismatched,[]);
 assert.deepEqual(source.map(x=>x.name),rows.map(r=>r[5]));
 for(let i=0;i<6;i++){
  assert.notEqual(source[i].system.description,before[i].system.description);
  assert.match(source[i].system.description,/^<p>Une pièce/);
  const doc=structuredClone(source[i]);doc.name=before[i].name;doc.system.description=before[i].system.description;
  assert.deepEqual(doc,before[i]);
 }
 assert.deepEqual(locks,[false,true]);assert.equal(writes.length,6);
 assert.equal((await localizeCoinCompendium(pack,'en')).updated,6);
 assert.deepEqual(source,before);assert.deepEqual(locks,[false,true,false,true]);
});
test('same-language passes never write or unlock, including after a FR update',async()=>{
 const {pack,writes,locks}=makePack();
 assert.equal((await localizeCoinCompendium(pack,'en')).updated,0);
 assert.deepEqual(writes,[]);assert.deepEqual(locks,[]);
 await localizeCoinCompendium(pack,'fr');
 assert.equal((await localizeCoinCompendium(pack,'fr')).updated,0);
 assert.equal(writes.length,6);assert.deepEqual(locks,[false,true]);
});
test('custom coin labels and descriptions are not overwritten',()=>{
 const d=structuredClone(canonical[1]);
 d.name='Gold of Arnor';d.system.description='<p>My own coin.</p>';
 assert.deepEqual(planCoinLocaleUpdate(d,'fr'),{});
 d.name=canonical[1].name;
 assert.deepEqual(planCoinLocaleUpdate(d,'fr'),{name:'Pièce d’or'});
});
test('unrelated, misidentified and missing items never change',async()=>{
 const d=structuredClone(canonical[0]);d.system.stackType='gp';
 assert.equal(planCoinLocaleUpdate(d,'fr'),null);
 const wrong=structuredClone(canonical[1]);wrong.flags['merp-ui'].collection='different';
 assert.equal(planCoinLocaleUpdate(wrong,'fr'),null);
 const {pack,writes}=makePack({documents:[d,wrong,...canonical.slice(2,5)]});
 const result=await localizeCoinCompendium(pack,'fr');
 assert.equal(result.updated,3);assert.equal(result.missing.length,1);assert.equal(result.mismatched.length,2);assert.equal(writes.length,3);
 assert.equal((await localizeCoinCompendium({...pack,collection:'other.pack'},'en')).skipped,true);
});
test('an already unlocked pack stays unlocked',async()=>{
 const {pack,locks}=makePack({locked:false});
 assert.equal((await localizeCoinCompendium(pack,'fr')).updated,6);
 assert.equal(pack.locked,false);assert.deepEqual(locks,[]);
});
test('pack lock is restored on write failure',async()=>{
 const {pack,locks}=makePack({fail:true});
 await assert.rejects(localizeCoinCompendium(pack,'fr'),/test failure/);
 assert.equal(pack.locked,true);assert.deepEqual(locks,[false,true]);
});
test('ready and content-language changes use the maintenance queue; no changes from a player or secondary GM',async()=>{
 const {pack,source}=makePack();
 const handlers={};let locale='fr', queued=0, reports=0;
 const game={ready:true,user:{id:'gm',isGM:true},users:{activeGM:{id:'gm'}},packs:new Map([[COIN_PACK,pack]])};
 registerCoinLocalizationHooks({hooks:{once:(k,fn)=>handlers[k]=fn,on:(k,fn)=>handlers[k]=fn},getGame:()=>game,getLanguage:()=>locale,queue:async fn=>{queued++;return fn();},report:()=>{reports++;},onError:e=>{throw e;}});
 await handlers.ready();assert.equal(source[0].name,rows[0][5]);
 await handlers.updateSetting({key:'other.setting'});assert.equal(queued,1);
 locale='en';await handlers.updateSetting({key:'merp-ui.contentLanguage'});assert.equal(source[0].name,rows[0][4]);assert.equal(queued,2);
 await handlers.updateSetting({key:'merp-ui.contentLanguage'});assert.equal(reports,2);
 game.user.isGM=false;await handlers.ready();assert.equal(queued,3);
 game.user.isGM=true;game.users.activeGM.id='another';await handlers.ready();assert.equal(queued,3);
});
// In a full Git checkout, cross-check the actual editorial sources and the
// official FR labels. The reduced local patch does not contain these files.
const hasSources = rows.every(r=>existsSync(new URL(`../source/coins/coin-${r[1]}.json`,import.meta.url))) && existsSync(new URL('../lang/fr.json',import.meta.url));
test('full repository: canonical coin sources and FR registry agree with the localization', {skip:!hasSources},()=>{
 const fr=JSON.parse(readFileSync(new URL('../lang/fr.json',import.meta.url),'utf8'));
 for(const row of rows){
  const doc=JSON.parse(readFileSync(new URL(`../source/coins/coin-${row[1]}.json`,import.meta.url),'utf8'));
  assert.equal(doc._id,row[0]);assert.equal(doc.system.exchange,row[3]);
  assert.equal(doc.name,row[4]);assert.equal(doc.system.description,`<p>${row[6]}</p>`);
  const patch=planCoinLocaleUpdate(doc,'fr');
  assert.equal(patch.name,fr[`MERPUI.Coins.${row[1][0].toUpperCase()+row[1].slice(1)}`]);
  assert.equal(patch.name,row[5]);assert.ok(patch['system.description']);
 }
});
