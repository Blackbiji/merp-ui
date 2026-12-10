import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {registerMerpCoinSystem,MERP_COIN_SYSTEM_ID} from '../scripts/merp-rmu/coin-system.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const manifest=read('module.json');
const sources=readdirSync(new URL('../source/coins/',import.meta.url)).filter(p=>p.endsWith('.json')).map(p=>read('source/coins/'+p));
const get=()=>{let result;registerMerpCoinSystem((id,config)=>{assert.equal(id,MERP_COIN_SYSTEM_ID);result=config;});return result;};
test('MERP registry uses all six original PR #34 IDs in descending value order',()=>{
 const cfg=get();
 assert.equal(MERP_COIN_SYSTEM_ID,'merp-ui-coins');
 assert.equal(cfg.label,'MERPUI.Coins.System');
 assert.deepEqual(cfg.coins.map(c=>c.uuid),["Compendium.merp-ui.merp-rmu-coins.Item.Bjop5DcjJ8Jy6wxM","Compendium.merp-ui.merp-rmu-coins.Item.jrATP5Dz0ft5g96a","Compendium.merp-ui.merp-rmu-coins.Item.XMuqFC4BrGixewxs","Compendium.merp-ui.merp-rmu-coins.Item.DKOpvWC1OOnysrSs","Compendium.merp-ui.merp-rmu-coins.Item.emcL7Ldvvwz3XEIc","Compendium.merp-ui.merp-rmu-coins.Item.UyZp5WuJKHYThL4v"]);
 assert.equal(sources.length,6);
 const docs=cfg.coins.map(c=>sources.find(d=>c.uuid.endsWith('.'+d._id)));
 assert.ok(docs.every(Boolean));
 assert.deepEqual(docs.map(d=>d.system.stackType),["mp","gp","sp","bp","cp","tp"]);
 assert.deepEqual(docs.map(d=>d.system.exchange),[100,10,1,0.1,0.01,0.001]);
 assert.equal(docs.filter(d=>d.system.exchange===1).length,1);
 assert.ok(docs.every(d=>d.type==='coin'&&d.system.stackable===true&&d.system.quantity===1&&d.system.weight===.25&&d.system.weightUnit==='oz'));
});
test('all registry labels translated; original source names remain canonical',()=>{
 const cfg=get();
 for(const lang of ['en','fr']){
  const dict=read('lang/'+lang+'.json');
  assert.equal(dict[cfg.label],'MERP');
  for(const c of cfg.coins)assert.ok(typeof dict[c.label]==='string'&&dict[c.label].length>0);
 }
 const dict=read('lang/en.json');
 for(const c of cfg.coins)assert.equal(dict[c.label],sources.find(d=>c.uuid.endsWith('.'+d._id)).name);
});
test('no automatic switch, and repeated registration cannot mutate the canonical definitions',()=>{
 const first=get();
 assert.notEqual(first.default,true);
 first.coins[0].uuid='mutated';
 assert.notEqual(get().coins[0].uuid,'mutated');
 const entry=readFileSync(new URL('../scripts/merp-ui.js',import.meta.url),'utf8');
 assert.ok(entry.includes('Hooks.once("rmu.registerCoinSystems", registerMerpCoinSystem)'));
});
test('twelfth pack is an Item pack outside the nine source synchronisation packs',()=>{
 assert.equal(manifest.packs.length,12);
 const pack=manifest.packs.find(p=>p.name==='merp-rmu-coins');
 assert.equal(pack.type,'Item');assert.equal(pack.system,'rmu');assert.equal(pack.path,'packs/merp-rmu-coins');
 assert.ok(manifest.packFolders.find(f=>f.name==='MERP-RMU').packs.includes(pack.name));
 const sync=read('source/compendiums/content-sync-manifest.json');
 assert.equal(sync.packs.length,9);assert.ok(!sync.packs.some(p=>p.name===pack.name));
});
