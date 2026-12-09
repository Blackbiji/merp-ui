import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const manifest=read('source/compendiums/content-sync-manifest.json');
const get=(pack,key)=>{
 const row=manifest.packs.find(p=>p.name===pack).sources.find(r=>r.key===key);
 assert.equal(createHash('sha256').update(readFileSync(row.file)).digest('hex'),row.hash);
 return {row,s:read(row.file)};
};
const bard=get('merp-rmu-professions','bard'),lores=get('merp-rmu-spell-lists','bard-lores');
test('Bard keeps native Essence chassis and exactly six official references plus Lores',()=>{
 const d=bard.s.document,base=read('data/merp-rmu/khazad.json');
 assert.equal(bard.row.id,'SCfSkXaByc7Dzrxq');
 assert.equal(d.system.realms,'Essence');assert.equal(d.system.spellCastingGroup,'Semi');
 assert.equal(d.system.numberOfBaseLists,7);
 assert.equal(d.flags['merp-ui'].nativeProfessionDefinition.document.system.numberOfBaseLists,7);
 assert.equal(base.rmuNativeProfessions.find(x=>x.key==='bard').document.system.numberOfBaseLists,7);
 const native=base.rmuNativeSpellLists.filter(x=>x.targetProfession==='Bard');
 assert.deepEqual(native.map(x=>x.name).sort(),['Controlling Songs','Entertaining Ways','Inspiring Songs','Item Lore','Sound Control','Sound Projection'].sort());
 assert.ok(native.every(x=>x.sourceProfession==='Bard'&&x.realm==='Essence'));
 const custom=read('data/merp-rmu/non-rmu-spell-lists.json').spellLists.filter(x=>x.document.system.profession==='Bard');
 assert.equal(custom.length,1);assert.deepEqual(custom[0].document,lores.s.document);
});
test('Lores preserves canonical identity and bilingual mechanics',()=>{
 const {row,s}=lores,spells=s.document.system.spells;
 assert.equal(row.id,'LrsBard8nH5s2XqP');
 assert.equal(s.document.system.listType,'Base');assert.equal(s.document.system.realms,'Essence');
 assert.deepEqual(spells.map(x=>x.level),[1,2,3,4,5,7,8,10,11,12,13,15,20,25,30,50]);
 assert.equal(spells[0].name,'Recall');assert.equal(spells[0].localizations.fr.name,'Souvenirs');
 assert.equal(s.localizations.fr.name,'Savoirs');
 assert.ok(s.localizations.fr.system.notes.includes("Toute tentative d'intrusion mentale contre la volonté de la cible"));
 assert.ok(s.localizations.en.system.notes.includes('unwilling mind'));
 for(const lang of ['fr','en']){
  const labels=read('lang/'+lang+'.json');
  for(const [i,sp] of spells.entries()){
   assert.equal(labels[sp.label],sp.localizations[lang].name);
   assert.equal(labels[sp.descriptionLabel],sp.localizations[lang].description);
   const loc=s.localizations[lang].system.spells[i];
   assert.equal(loc.profession,'Bard');assert.equal(loc.level,sp.level);
   assert.equal(loc.name,sp.localizations[lang].name);
   assert.ok(loc.description.length>0);
  }
 }
 assert.ok(read('data/merp-rmu/native-spell-translations.json').lists['Inspiring Songs'].fr.spells['Song of Sharing I'].description.includes('Pont Aérien (Lofty Bridge)'));
});
test('official Foundry extraction sees both canonical IDs in the generated distribution packs',async()=>{
 if(process.env.MERPUI_OFFLINE_PACK_COMPACTION!=='1')return;
 const {extractPack}=await import('@foundryvtt/foundryvtt-cli');
 const {mkdtempSync,readdirSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const out=mkdtempSync(join(tmpdir(),'merp-bard-'));
 try{
  for(const [pack,row] of [['merp-rmu-professions',bard.row],['merp-rmu-spell-lists',lores.row]]){
   const dest=join(out,pack);await extractPack('packs/'+pack,dest,{documentType:'Item',yaml:false});
   const docs=readdirSync(dest,{recursive:true}).filter(x=>x.endsWith('.json')).map(x=>read(join(dest,x)));
   const matches=docs.filter(x=>x._id===row.id);
   assert.equal(matches.length,1);
   const item=matches[0];
   if(row.key==='bard')assert.equal(item.system.numberOfBaseLists,7);
   else {assert.equal(item.system.profession,'Bard');assert.equal(item.system.spells.length,16);assert.ok(item.folder);}
  }
 }finally{rmSync(out,{recursive:true,force:true})}
});
