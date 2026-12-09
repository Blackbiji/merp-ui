#!/usr/bin/env node
/**
 * Transitional offline builder: apply the canonical Bard sources to the
 * distribution seed packs. No tracked binaries are committed, no live world
 * or official RMU pack is opened. Complete seed-free reconstruction is a
 * separate migration; this step deliberately preserves unrelated records.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ClassicLevel} from 'classic-level';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
assert.equal(process.env.CI,'true');
assert.equal(process.env.MERPUI_OFFLINE_PACK_COMPACTION,'1');
const manifest=json('source/compendiums/content-sync-manifest.json');
const record=(pack,key)=>manifest.packs.find(p=>p.name===pack).sources.find(r=>r.key===key);
const read=(pack,key)=>{
 const r=record(pack,key),raw=readFileSync(r.file);
 assert.equal(createHash('sha256').update(raw).digest('hex'),r.hash);
 return [r,JSON.parse(raw)];
};
const metadata=(s,r,pack,lang)=>({
 compendiumSourceKey:s.key,compendiumPack:pack,compendiumSourceFile:s.sourceFile,
 compendiumFolderKey:s.folderKey??null,compendiumBuildLanguage:lang,
 compendiumLocalizations:s.localizations,compendiumAgeVariants:s.ageVariants??null,
 compendiumFolderPath:s.compendiumFolderPath,compendiumFolderKeyPath:s.compendiumFolderKeyPath,
 compendiumResolverBacked:Boolean(s.resolverBacked),compendiumSourceHash:r.hash
});
async function withPack(pack,fn){
 const db=new ClassicLevel('packs/'+pack,{keyEncoding:'utf8',valueEncoding:'utf8',createIfMissing:false});
 await db.open();try{await fn(db)}finally{await db.close()}
}
const flags=d=>d.flags?.['merp-ui']??{};
const put=(db,k,v)=>db.put(k,JSON.stringify(v));
const profPack='merp-rmu-professions',spellPack='merp-rmu-spell-lists';
const [pr,p]=read(profPack,'bard'),[sr,s]=read(spellPack,'bard-lores');
assert.equal(pr.id,'SCfSkXaByc7Dzrxq');
assert.equal(sr.id,'LrsBard8nH5s2XqP');
assert.equal(p.document.system.numberOfBaseLists,7);
assert.equal(s.document.system.profession,'Bard');
assert.equal(s.document.system.spells.length,16);
await withPack(profPack,async db=>{
 const k='!items!'+pr.id,doc=JSON.parse(await db.get(k));
 assert.equal(doc._id,pr.id);assert.equal(doc.type,'profession');
 assert.ok([flags(doc).key,flags(doc).compendiumSourceKey].includes('bard'));
 const lang=flags(doc).compendiumBuildLanguage==='fr'?'fr':'en';
 doc.system.numberOfBaseLists=7;
 doc.system.description=p.localizations[lang].system.description;
 doc.flags['merp-ui']={...flags(doc),...metadata(p,pr,profPack,lang),
  nativeProfessionDefinition:p.document.flags['merp-ui'].nativeProfessionDefinition};
 await put(db,k,doc);
});
await withPack(spellPack,async db=>{
 const folders=[],items=[];
 for await(const [k,v] of db.iterator()){
  if(k.startsWith('!folders!'))folders.push(JSON.parse(v));
  else if(k.startsWith('!items!'))items.push(JSON.parse(v));
 }
 const findFolder=(key,names)=>folders.filter(f=>flags(f).compendiumFolderKey===key||names.includes(f.name));
 const parent=findFolder('spell-lists-essence',['Essence Spell Lists','Listes de Sorts d’Essence',"Listes de Sorts d'Essence"]);
 assert.equal(parent.length,1,'Expected existing Essence folder');
 const candidates=findFolder('spell-lists-essence-bard',['Bard (Base)','Barde (Base)']);
 assert.ok(candidates.length<=1,'Duplicate Bard folders');
 let folder=candidates[0];
 if(folder){
  assert.equal(folder.folder,parent[0]._id);
 }else{
  const fid='FldBardLores001A';
  assert.ok(!folders.some(f=>f._id===fid),'Bard folder ID collision');
  folder={_id:fid,name:'Bard (Base)',type:'Item',folder:parent[0]._id,sort:0,sorting:'a',color:null,
   flags:{'merp-ui':{compendiumFolderKey:s.folderKey}}};
  await put(db,'!folders!'+fid,folder);
 }
 const same=items.filter(d=>flags(d).key===s.key||flags(d).compendiumSourceKey===s.key);
 assert.ok(same.length<=1&&same.every(d=>d._id===sr.id),'Lores identity conflict');
 assert.ok(!items.some(d=>d._id===sr.id&&!same.includes(d)),'Lores ID collision');
 const doc=structuredClone(s.document);
 doc._id=sr.id;doc.folder=folder._id;doc.sort=same[0]?.sort??0;
 doc.flags['merp-ui']={...flags(doc),...metadata(s,sr,spellPack,'en')};
 await put(db,'!items!'+sr.id,doc);
});
console.log(JSON.stringify({bardId:pr.id,loresId:sr.id,baseLists:7,spells:16,offlineSeedBuilder:true}));
