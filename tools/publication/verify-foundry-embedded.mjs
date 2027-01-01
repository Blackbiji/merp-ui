#!/usr/bin/env node
/**
 * Third-party/official round-trip validation, not a homegrown LevelDB counter:
 * the official @foundryvtt/foundryvtt-cli extractor reconstructs parent
 * RollTables/Actors from their separately stored embedded documents.
 * A missing or incorrect !tables.results! or !actors.items! linkage causes
 * the extraction/count checks to fail before any GitHub release is published.
 */
import {extractPack} from '@foundryvtt/foundryvtt-cli';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {verifySpeciesLore} from './species-lore.mjs';
import {verifyBestiaryLore} from './bestiary-lore.mjs';

const out=mkdtempSync(join(tmpdir(),'merp-ui-foundry-extract-'));
const getDocs=dir=>readdirSync(dir,{recursive:true})
 .filter(name=>name.endsWith('.json')).map(name=>
 JSON.parse(readFileSync(join(dir,name),'utf8')));
try{
 const loreDir=join(out,'lore'),creaturesDir=join(out,'creatures');
 await extractPack('packs/merp-ui-lore',loreDir,{documentType:'RollTable',yaml:false});
 await extractPack('packs/merp-ui-creatures',creaturesDir,{documentType:'Actor',yaml:false});
 const rulesDir=join(out,'rules');
 await extractPack('packs/merp-rmu-rules',rulesDir,{documentType:'JournalEntry',yaml:false});
 const rules=getDocs(rulesDir).filter(x=>x._key?.startsWith('!journal!'));
 assert.equal(rules.length,16);
 for (const [source,id] of [['modules','MerpModules0231x'],['skill-checks','MerpSkillChecks2']]) {
   const expected=JSON.parse(readFileSync('editorial/'+source+'.json','utf8'));
   const matches=rules.filter(doc=>doc.flags?.['merp-ui']?.compendiumSourceKey===source);
   assert.equal(matches.length,1,source+' missing or duplicated in Rules & References');
   const [guide]=matches;
   assert.equal(guide._id,id);
   assert.equal(guide.name,expected.fr.name);
   assert.equal(guide.ownership.default,2);
   assert.deepEqual(guide.flags['merp-ui'].compendiumLocalizations,expected);
   assert.equal(guide.pages.length,expected.fr.pages.length);
   assert.equal(guide.pages.length,source==='modules'?1:5);
   if(source==='skill-checks')assert.deepEqual(guide.flags['merp-ui'].compendiumLocalizationPageIds,guide.pages.map(page=>page._id));
   for (const [i,page] of guide.pages.entries()) {
     assert.equal(page._id,source==='modules'?'MerpModGuide0231':'MerpSkillsPg'+String(i+1).padStart(4,'0'));
     assert.equal(page.name,expected.fr.pages[i].name);
     assert.equal(page.text.content,expected.fr.pages[i].text.content);
     assert.equal(page.type,'text');
     assert.equal(page.sort,(i+1)*100000);
     assert.equal(page.ownership.default,-1);
   }
 }
 const rawLore=getDocs(loreDir),rawActors=getDocs(creaturesDir);
 const tables=rawLore.filter(x=>x._key?.startsWith('!tables!'));
 const actors=rawActors.filter(x=>x._key?.startsWith('!actors!'));
 const folders=rawActors.filter(x=>x._key?.startsWith('!folders!'));
 const legacy=tables.filter(t=>t.flags?.['merp-ui']?.creatureLoreTable);
 const bestiary=tables.filter(t=>t.flags?.['merp-ui']?.fieldLore);
 const loreFolders=rawLore.filter(x=>x._key?.startsWith('!folders!'));
 assert.equal(tables.length,283,'Official Foundry extractor must find 283 tables');
 assert.equal(tables.reduce((count,t)=>count+t.results.length,0),3584);
 verifySpeciesLore(legacy);
 verifyBestiaryLore(bestiary,loreFolders);
 assert.equal(actors.length,298,'Official Foundry extractor must find 298 Actors');
 assert.equal(folders.length,26,'Official Foundry extractor must find 26 folders');
 const counts=new Map([['wolf',535],['warg',520]]);
 for(const table of legacy){
  const key=table.flags?.['merp-ui']?.creatureLoreTable?.creatureKey;
  assert.ok(counts.has(key),'Unexpected Lore species '+key);
  assert.equal(table.results?.length,counts.get(key),
   'Official extractor did not reconstruct embedded result documents for '+key);
  assert.ok(table.results.every(row=>typeof row==='object' && row._id
   &&row.flags?.['merp-ui']?.creatureLoreEntry?.creatureKey===key
   &&typeof row.description==='string'&&row.description.length>200),
   'Native TableResults are missing or not hydrated for '+key);
  if(key==='wolf'||key==='warg'){
   const regions=new Set(table.results.filter(x=>
     x.flags?.['merp-ui']?.creatureLoreEntry?.loreKind==='region'
     ).map(x=>x.flags['merp-ui'].creatureLoreEntry.regionKey));
   assert.equal(regions.size,32,'Foundry extractor does not see 32 '+key+' regions');
  }
 }
 let embeddedCount=0;
 for(const actor of actors){
   if(actor.flags?.['merp-ui']?.creatureProfile){assert.equal(actor.items?.length??0,0); assert.ok(actor.flags['merp-ui'].journalUuid);continue;}
   const kind=actor.flags?.['merp-ui']?.creatureLore?.key;
   const count=kind==='wolf'?27:kind==='warg'?28:null;
   assert.ok(count,'Unknown Actor '+actor.name);
   assert.equal(actor.items?.length,count,'Actor Items are not embedded in '+actor.name);
   assert.ok(actor.items.every(x=>typeof x==='object'&&x._id&&x.name&&x.type),
     'Foundry extraction failed for Actor Items in '+actor.name);
   embeddedCount+=actor.items.length;
   assert.ok(actor.system?.description?.includes('merp-ui-lore-catalogue'),
     'Creature description lost its Lore controls: '+actor.name);
   if(kind==='wolf'){
     assert.ok(actor.system?.notes?.length>5000
       &&actor.system.notes.includes('À l’intention du Meneur'),
       'Wolf Notes are empty after official extractor round-trip');
   }
 }
 assert.equal(embeddedCount,55);
 console.log('Official Foundry CLI extraction: '+JSON.stringify({
  ruleJournals:rules.length,skillCheckPages:rules.find(x=>x._id==='MerpSkillChecks2').pages.length,
  tables:tables.length,results:tables.reduce((a,x)=>a+x.results.length,0),
  regionsPerSpecies:32,actors:actors.length,embeddedItems:embeddedCount,folders:folders.length,
  wolfNotesRestored:true,speciesLoreVerified:legacy.length,fieldLoreVerified:bestiary.length,loreFolders:loreFolders.length
 }));
}finally{
 rmSync(out,{recursive:true,force:true});
}
