import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {localizeManagedDocument} from '../scripts/merp-rmu/localization.js';
import {loadCompendiumSource,planSourceDocumentUpdate} from '../scripts/merp-rmu/content-sync.js';
import {planCompendiumLocaleUpdate} from '../scripts/merp-rmu/compendium-content.js';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const clone=structuredClone;
const merge=(base,patch)=>{const r=clone(base);for(const [k,v] of Object.entries(patch)){r[k]=v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'&&!Array.isArray(r[k])?merge(r[k],v):clone(v);}return r;};
globalThis.foundry={utils:{deepClone:clone,mergeObject:merge}};
globalThis.fetch=async p=>({ok:true,json:async()=>read(resolve(String(p).replace(/^modules\/merp-ui\//,'')))});
const manifest=read('source/compendiums/content-sync-manifest.json');
const pack=manifest.packs.find(p=>p.name==='merp-rmu-spell-lists');
const apply=(doc,patch)=>{for(const [key,val] of Object.entries(patch)){const keys=key.split('.');let cur=doc;for(const k of keys.slice(0,-1))cur=cur[k]??={};cur[keys.at(-1)]=clone(val);}};
const mock=doc=>({toObject:()=>clone(doc),get flags(){return doc.flags;},get name(){return doc.name;}});
test('all 37 custom list sources round trip FR/EN/FR: 750 individual spell names and descriptions, mechanics preserved',async()=>{
 let count=0;
 for(const row of pack.sources){
  const s=await loadCompendiumSource(pack,row);const source=clone(s);const doc=clone(s.document);doc._id=row.id;
  for(const lang of ['fr','en','fr']){
   const plan=planSourceDocumentUpdate(mock(doc),s,row,pack.name,lang);apply(doc,plan.patch);
   const expected=s.document.system.spells;
   assert.equal(doc.system.spells.length,expected.length,row.key);
   for(const [i,spell] of doc.system.spells.entries()){
    const original=expected[i];
    assert.equal(spell.name,original.localizations[lang].name,row.key+' '+spell.level);
    assert.equal(spell.description,original.localizations[lang].description,row.key+' '+spell.level);
    assert.equal(spell.spellList,doc.system.name??doc.name);
    assert.equal(spell.localizations,undefined);
    for(const k of ['level','label','descriptionLabel','aoe','duration','range','spellType','profession','listType'])assert.deepEqual(spell[k],original[k],row.key+' '+k);
   }
   assert.equal(doc._id,row.id);
   assert.deepEqual(planSourceDocumentUpdate(mock(doc),s,row,pack.name,lang),{patch:{},pages:[]});
   assert.deepEqual(planCompendiumLocaleUpdate(doc,s.localizations,lang,'Item'),{patch:{},pages:[]});
  }
  assert.deepEqual(s,source);count+=s.document.system.spells.length;
 }
 assert.equal(pack.sources.length,37);assert.equal(count,750);
});
test('native list without embedded translations is left untouched',()=>{
 const doc={type:'spell-list',name:'Native',system:{spells:[{name:'Native spell',level:1,profession:'Mentalist'}]}};
 assert.deepEqual(localizeManagedDocument(doc,null,'fr'),doc);
});
test('validated Meditative Healing terms appear in stored French spell data',async()=>{
 const row=pack.sources.find(r=>r.key==='herutano-meditative-healing-tc');const s=await loadCompendiumSource(pack,row);
 const doc=localizeManagedDocument(s.document,s.localizations,'fr');const names=new Map(doc.system.spells.map(x=>[x.level,x.name]));
 assert.equal(names.get(6),'Consolidation de Fracture');assert.equal(names.get(7),'Réparation des Tendons / des Muscles');assert.equal(names.get(50),'Renouvellement Véritable');
});
