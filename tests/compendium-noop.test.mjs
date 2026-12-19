import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root = process.cwd();
const {planCompendiumLocaleUpdate,localizeCompendiumPack} = await import(pathToFileURL(resolve(root,'scripts/merp-rmu/compendium-content.js')).href);
const {sameJsonValue} = await import(pathToFileURL(resolve(root,'scripts/merp-rmu/compendium-diff.js')).href);
const {loadCompendiumSource,planSourceDocumentUpdate} = await import(pathToFileURL(resolve(root,'scripts/merp-rmu/content-sync.js')).href);
const {localizeManagedDocument} = await import(pathToFileURL(resolve(root,'scripts/merp-rmu/localization.js')).href);
const {localizeJournalDocument} = await import(pathToFileURL(resolve(root,'scripts/merp-rmu/content-localization.js')).href);
const clone=structuredClone;
const merge=(base, patch)=>{
 const result=clone(base);
 for (const [k,v] of Object.entries(patch)) {
   result[k]=v&&typeof v==='object'&&!Array.isArray(v)&&result[k]&&typeof result[k]==='object'&&!Array.isArray(result[k])?merge(result[k],v):clone(v);
 }
 return result;
};
globalThis.foundry={utils:{deepClone:clone,mergeObject:merge}};
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(resolve(root,url.replace(/^modules\/merp-ui\//,'')),'utf8'))});
const set=(doc,path,val)=>{
 const keys=path.split('.');let cur=doc;
 for(const k of keys.slice(0,-1))cur=cur[k]??={};
 cur[keys.at(-1)]=clone(val);
};
const apply=(doc,plan)=>{
 for(const [k,v] of Object.entries(plan.patch))set(doc,k,v);
 for(const p of plan.pages){const page=doc.pages.find(x=>x._id===p._id);assert.ok(page);for(const [k,v] of Object.entries(p))if(k!=='_id')set(page,k,v);}
};
const empty=p=>assert.deepEqual(p,{patch:{},pages:[]});
const manifest=JSON.parse(readFileSync('source/compendiums/content-sync-manifest.json','utf8'));
let count=0,switches=0,changed=0,pageChanges=0;
test('all 624 actual catalogue records: same-locale no-op, FR/EN/FR convergence, stable IDs and flags',async()=>{
 for(const pack of manifest.packs){
  for(const row of pack.sources){
   const s=await loadCompendiumSource(pack,row);
   const journal=pack.type==='JournalEntry';
   const doc=(journal?localizeJournalDocument:localizeManagedDocument)(s.document,s.localizations,'fr');
   doc._id=row.id;
   if(doc.type==='culture')delete doc.system.culture;
   for(const [i,page] of (doc.pages??[]).entries()){page._id??=`page-${i}`;page.title??={};page.title.show=false;}
   doc.flags??={};doc.flags['test-preserve']={sentinel:true};
   doc.flags['merp-ui']??={};doc.flags['merp-ui'].compendiumLocalizations=clone(s.localizations);
   const beforeFlags=clone(doc.flags);const ids=(doc.pages??[]).map(x=>x._id);
   // A managed settings guide and user-added pages must remain unchanged.
   const extras=journal? [{_id:'user-page-test',name:'User-added page',text:{content:'Personal notes'},title:{show:true}}]:[];
   if(journal)doc.pages.push(...extras);
   for(const locale of ['fr','en','fr','fr']){
    const plan=planCompendiumLocaleUpdate(doc,s.localizations,locale,pack.type);
    if(locale==='en'||switches%4===2){changed+=Object.keys(plan.patch).length>0||plan.pages.length>0?1:0;pageChanges+=plan.pages.length;}
    if(switches%4===0||switches%4===3)empty(plan);
    apply(doc,plan);
    empty(planCompendiumLocaleUpdate(doc,s.localizations,locale,pack.type));
    const wanted=(journal?localizeJournalDocument:localizeManagedDocument)(s.document,s.localizations,locale);
    assert.equal(doc.name,wanted.name,`${row.key}/${locale}`);
    assert.equal(doc._id,row.id);
    if(journal){assert.deepEqual(doc.pages.slice(0,ids.length).map(x=>x._id),ids);assert.deepEqual(doc.pages.at(-1),extras[0]);}
    assert.deepEqual(doc.flags,beforeFlags);
    switches++;
   }
   count++;
  }
 }
 assert.equal(count,624);console.log({count,switches,changed,pageChanges});
});
test('object key order is irrelevant; arrays, absent values, and values remain significant',()=>{
 assert.ok(sameJsonValue({a:1,b:[{x:1,y:2}]},{b:[{y:2,x:1}],a:1}));
 assert.ok(!sameJsonValue([1,2],[2,1]));assert.ok(!sameJsonValue({a:null},{}));assert.ok(!sameJsonValue({a:1},{a:2}));
});
test('actual pack write path: no lock or writes when unchanged, narrow update on switch, retry and restore lock on failure',async()=>{
 const localizations={fr:{name:'Loup',system:{description:'FR'}},en:{name:'Wolf',system:{description:'EN'}}};
 const flags={'merp-ui':{compendiumLocalizations:localizations},other:{big:'unchanged'}};
 const source={_id:'a',name:'Loup',type:'race',system:{description:'FR',mechanic:12},flags};
 let writes=[],locks=[],fail=false;
 const document={id:'a',toObject:()=>clone(source),update:async(p,o)=>{assert.equal(o.diff,undefined);if(fail)throw Error('test fail');writes.push(p);apply(source,{patch:p,pages:[]});}};
 const pack={collection:'merp-ui.test',documentName:'Item',locked:true,getIndex:async()=>[{_id:'a',flags}],getDocument:async()=>document,configure:async o=>{locks.push(o.locked);pack.locked=o.locked;}};
 assert.equal((await localizeCompendiumPack(pack,'fr')).updated,0);assert.deepEqual(locks,[]);assert.deepEqual(writes,[]);
 assert.equal((await localizeCompendiumPack(pack,'en')).updated,1);assert.deepEqual(writes,[{name:'Wolf','system.description':'EN'}]);assert.deepEqual(locks,[false,true]);
 assert.equal((await localizeCompendiumPack(pack,'en')).updated,0);assert.equal(writes.length,1);
 fail=true;await assert.rejects(localizeCompendiumPack(pack,'fr'),/test fail/);assert.equal(pack.locked,true);
 fail=false;await localizeCompendiumPack(pack,'fr');assert.equal(source.name,'Loup');assert.equal(source.system.mechanic,12);assert.deepEqual(source.flags,flags);
});
test('Journal page writes use real embedded IDs and preserve independent settings guide',async()=>{
 const localizations={fr:{name:'Livre',pages:[{name:'Page FR',text:{content:'FR'}},{name:'Guide FR',text:{content:'WRONG'}}]},en:{name:'Book',pages:[{name:'Page EN',text:{content:'EN'}},{name:'Guide EN',text:{content:'WRONG'}}]}};
 const flags={'merp-ui':{compendiumLocalizations:localizations}};
 const guide={_id:'guide',name:'Dedicated Guide',title:{show:false},text:{content:'Independent'},flags:{'merp-ui':{settingsGuidePage:true}}};
 const source={_id:'journal',name:'Livre',flags,pages:[{_id:'page',name:'Page FR',title:{show:false},text:{content:'FR'}},clone(guide)]};
 const document={id:'journal',toObject:()=>clone(source),update:async p=>apply(source,{patch:p,pages:[]})};
 let pageWrites=0;
 globalThis.JournalEntryPage={updateDocuments:async (pages,options)=>{assert.equal(options.parent,document);assert.equal(pages.length,1);assert.equal(pages[0]._id,'page');pageWrites++;apply(source,{patch:{},pages});}};
 const pack={collection:'merp-ui.test',documentName:'JournalEntry',locked:true,getIndex:async()=>[{_id:'journal',flags}],getDocument:async()=>document,configure:async o=>{pack.locked=o.locked;}};
 assert.equal((await localizeCompendiumPack(pack,'fr')).updated,0);
 const res=await localizeCompendiumPack(pack,'en');assert.equal(res.updated,1);assert.equal(res.pageUpdates,1);assert.equal(pageWrites,1);assert.equal(source.pages[0].text.content,'EN');assert.deepEqual(source.pages[1],guide);assert.equal((await localizeCompendiumPack(pack,'en')).updated,0);
});
test('source sync does not rewrite reordered metadata',async()=>{
 const pack=manifest.packs.find(p=>p.name==='merp-rmu-races');const row=pack.sources[0];const s=await loadCompendiumSource(pack,row);
 const data=localizeManagedDocument(s.document,s.localizations,'fr');data._id=row.id;
 const f=data.flags['merp-ui'];Object.assign(f,{compendiumSourceKey:s.key,compendiumPack:pack.name,compendiumSourceFile:s.sourceFile??null,compendiumFolderKey:s.folderKey??null,compendiumBuildLanguage:'fr',compendiumLocalizations:Object.fromEntries(Object.entries(s.localizations).reverse()),compendiumAgeVariants:s.ageVariants??null,compendiumFolderPath:s.compendiumFolderPath??{fr:[],en:[]},compendiumFolderKeyPath:s.compendiumFolderKeyPath??[],compendiumResolverBacked:Boolean(s.resolverBacked),compendiumSourceHash:row.hash});
 const d={toObject:()=>clone(data),name:data.name,flags:data.flags};empty(planSourceDocumentUpdate(d,s,row,pack.name,'fr'));
 data.system.description='A genuine editorial change';assert.ok(Object.hasOwn(planSourceDocumentUpdate(d,s,row,pack.name,'fr').patch,'system.description'));
});

test('RMU derived Item identities: source sync and locale sync converge with absent persisted aliases across all 624 sources',async()=>{
 const alias={race:'race',culture:'culture',profession:'profession',skill:'name',talent:'name'};
 let checked=0,omitted=0;
 for(const pack of manifest.packs){
  for(const row of pack.sources){
   const s=await loadCompendiumSource(pack,row);const journal=pack.type==='JournalEntry';
   const data=(journal?localizeJournalDocument:localizeManagedDocument)(s.document,s.localizations,'fr');data._id=row.id;
   if(alias[data.type]&&Object.hasOwn(data.system??{},alias[data.type])){delete data.system[alias[data.type]];omitted++;}
   for(const [i,page] of (data.pages??[]).entries()){page._id??=`page-${i}`;page.title??={};page.title.show=false;}
   data.flags??={};data.flags['merp-ui']??={};
   Object.assign(data.flags['merp-ui'],{compendiumSourceKey:s.key,compendiumPack:pack.name,compendiumSourceFile:s.sourceFile??null,compendiumFolderKey:s.folderKey??null,compendiumBuildLanguage:'fr',compendiumLocalizations:clone(s.localizations),compendiumAgeVariants:clone(s.ageVariants??null),compendiumFolderPath:clone(s.compendiumFolderPath??{fr:[],en:[]}),compendiumFolderKeyPath:clone(s.compendiumFolderKeyPath??[]),compendiumResolverBacked:Boolean(s.resolverBacked),compendiumSourceHash:row.hash});
   const doc={toObject:()=>clone(data),get name(){return data.name},get flags(){return data.flags},get pages(){return {contents:(data.pages??[]).map(p=>({...p,id:p._id}))}}};
   for(const [i,lang] of ['fr','en','fr'].entries()){
    const plan=planSourceDocumentUpdate(doc,s,row,pack.name,lang);
    if(i===0)empty(plan);
    if(alias[data.type])assert.ok(!Object.hasOwn(plan.patch,`system.${alias[data.type]}`),row.key);
    apply(data,plan);empty(planSourceDocumentUpdate(doc,s,row,pack.name,lang));
    empty(planCompendiumLocaleUpdate(data,s.localizations,lang,pack.type));
    const target=(journal?localizeJournalDocument:localizeManagedDocument)(s.document,s.localizations,lang);
    assert.equal(data.name,target.name,row.key);
    assert.equal(data._id,row.id);
   }
   checked++;
  }
 }
 assert.equal(checked,624);assert.ok(omitted>=126);console.log({checked,omitted,sourcePasses:checked*3});
});
test('persisted identity fields and spell-list profession remain meaningful',async()=>{
 const {isAbsentDerivedItemAlias}=await import(pathToFileURL(resolve(root,'scripts/merp-rmu/compendium-diff.js')).href);
 for(const [type,field] of Object.entries({race:'race',profession:'profession',skill:'name',talent:'name',culture:'culture'})){
  assert.ok(isAbsentDerivedItemAlias({type,system:{}},`system.${field}`));
  assert.ok(!isAbsentDerivedItemAlias({type,system:{[field]:'old'}},`system.${field}`));
  const loc={fr:{name:'FR',system:{[field]:'new'}},en:{name:'EN',system:{[field]:'other'}}};
  assert.equal(planCompendiumLocaleUpdate({name:'FR',type,system:{[field]:'old'}},loc,'fr','Item').patch[`system.${field}`],'new');
  assert.equal(planCompendiumLocaleUpdate({name:'FR',type,system:{}},loc,'en','Item').patch.name,'EN');
 }
 assert.ok(!isAbsentDerivedItemAlias({type:'spell-list',system:{}},'system.profession'));
 assert.equal(planCompendiumLocaleUpdate({name:'Spell',type:'spell-list',system:{}},{fr:{name:'Spell',system:{profession:'Magician'}}},'fr','Item').patch['system.profession'],'Magician');
});
test('campaign languages: actual updates rather than matched entries; no duplicate setting writes',async()=>{
 const {syncRmuCampaignLanguages}=await import(pathToFileURL(resolve(root,'scripts/merp-rmu/culture-languages.js')).href);
 const source=JSON.parse(readFileSync('data/merp-rmu/khazad.json','utf8'));
 let current=[{name:'Custom language',spoken:true,flags:{custom:1}}],writes=0;
 globalThis.game={user:{isGM:true},system:{id:'rmu'},settings:{get:()=>clone(current),set:async(a,b,v)=>{writes++;current=clone(v);}}};
 const fr=await syncRmuCampaignLanguages(source,{language:'fr'});assert.equal(fr.added,41);assert.equal(fr.updated,0);assert.equal(writes,1);
 const repeat=await syncRmuCampaignLanguages(source,{language:'fr'});assert.equal(repeat.updated,0);assert.equal(repeat.unchanged,41);assert.equal(repeat.changed,false);assert.equal(writes,1);
 current=current.map(x=>Object.fromEntries(Object.entries(x).reverse()));
 assert.equal((await syncRmuCampaignLanguages(source,{language:'fr'})).changed,false);assert.equal(writes,1);
 const en=await syncRmuCampaignLanguages(source,{language:'en'});assert.ok(en.updated>0);assert.equal(writes,2);
 const again=await syncRmuCampaignLanguages(source,{language:'en'});assert.equal(again.updated,0);assert.equal(again.changed,false);assert.equal(writes,2);
 assert.deepEqual(current.find(x=>x.name==='Custom language'),{name:'Custom language',spoken:true,flags:{custom:1}});
});

test('campaign language capabilities: oral languages, pictographs and independent signals',async()=>{
 const {merpRmuCampaignLanguagesFromCultures,syncRmuCampaignLanguages,normalizeCampaignLanguageKey}=await import(pathToFileURL(resolve(root,'scripts/merp-rmu/culture-languages.js')).href);
 const data=JSON.parse(readFileSync('data/merp-rmu/khazad.json','utf8'));
 const capabilities=entries=>new Map(entries.filter(e=>e.flags?.merpUiTechnicalName).map(e=>[normalizeCampaignLanguageKey(e.flags.merpUiTechnicalName),e]));
 const onlySignals=['iglishmek','waildyth'];
 for(const entry of data.items??[]) for(const l of entry.document?.flags?.['merp-ui']?.languages?.starting??[]){
  if(['labba','debased-labba'].includes(normalizeCampaignLanguageKey(l.name))) assert.equal(l.written,0,entry.key);
 }
 for(const languageCode of ['fr','en']){
  const generated=capabilities(merpRmuCampaignLanguagesFromCultures(data,{languageCode}));
  assert.equal(generated.size,41);
  assert.deepEqual([...generated].filter(([,e])=>e.signaled).map(([k])=>k).sort(),onlySignals);
  for(const key of onlySignals){const e=generated.get(key);assert.equal(e.spoken,false);assert.equal(e.written,false);assert.equal(e.lipReading,false);}
  for(const key of ['labba','debased-labba']){const e=generated.get(key);assert.equal(e.spoken,true);assert.equal(e.written,false);assert.equal(e.signaled,false);}
  for(const key of ['pukael','khuzdul','honnin']){const e=generated.get(key);assert.equal(e.written,true);assert.equal(e.signaled,false);}
 }
 // Simulate an existing pre-revision world with all language boxes checked.
 let current=merpRmuCampaignLanguagesFromCultures(data,{languageCode:'fr'}).filter(e=>e.name!=='Iglishmêk').map(e=>({...e,written:true,signaled:true}));
 current.push({name:'Custom language',spoken:true,signaled:true,flags:{custom:1}});
 let writes=0;globalThis.game={user:{isGM:true},system:{id:'rmu'},settings:{get:()=>clone(current),set:async(a,b,v)=>{writes++;current=clone(v);}}};
 const result=await syncRmuCampaignLanguages(data,{language:'fr'});assert.equal(result.added,1);assert.equal(writes,1);
 const actual=capabilities(current);
 assert.deepEqual([...actual].filter(([,e])=>e.signaled).map(([k])=>k).sort(),onlySignals);
 assert.equal(actual.get('labba').written,false);assert.equal(actual.get('debased-labba').written,false);
 assert.equal(current.find(e=>e.name==='Custom language').signaled,true);
 assert.equal((await syncRmuCampaignLanguages(data,{language:'fr'})).changed,false);assert.equal(writes,1);
});

test('Culture picker covers every canonical culture with the correct race', async()=>{
 const pack=manifest.packs.find(p=>p.name==='merp-rmu-cultures');
 const picker=readFileSync('scripts/merp-rmu/rmu-picker-overlay.js','utf8');
 const block=picker.match(/const MERP_CULTURE_RACE_BY_DOCUMENT_ID = Object\.freeze\(\{([\s\S]*?)\}\);/);
 assert.ok(block,'Culture picker compatibility map missing');
 const entries=[...block[1].matchAll(/"([^"]+)": "(race-[^"]+)"/g)].map(m=>[m[1],m[2]]);
 const actual=new Map(entries);
 assert.equal(actual.size,entries.length,'Duplicate picker ID');
 assert.equal(actual.size,pack.sources.length,'Picker must cover the complete culture manifest');
 const counts=new Map();
 for(const row of pack.sources){
  const source=await loadCompendiumSource(pack,row);
  const race=source.document.flags['merp-ui'].raceCanonicalKey;
  assert.ok(race,row.key);
  assert.equal(actual.get(row.id),race,row.key);
  counts.set(race,(counts.get(race)??0)+1);
 }
 assert.equal(counts.get('race-humans'),35);
 assert.equal(counts.get('race-dunedain'),4);
});

test('Geographic picker groups match the complete publication classification',()=>{
 const pack=manifest.packs.find(p=>p.name==='merp-rmu-cultures');
 const picker=readFileSync('scripts/merp-rmu/rmu-picker-overlay.js','utf8');
 const block=picker.match(/const MERP_HUMAN_CULTURE_REGIONS = Object\.freeze\((\[[\s\S]*?\])\);/);
 assert.ok(block);
 const groups=JSON.parse(block[1]);
 const stage=JSON.parse(readFileSync('tools/publication/southern-cultures-work.json','utf8'));
 const ids=new Map(pack.sources.map(row=>[row.key,row.id]));
 assert.deepEqual(groups,stage.regions.map(([slug,fr,en,keys])=>[slug,fr,en,keys.map(key=>ids.get(key))]));
 const all=groups.flatMap(group=>group[3]);
 assert.equal(all.length,35);
 assert.equal(new Set(all).size,35);
});
test('Validated racial and new cultural summaries carry one bilingual heading each',async()=>{
 const stage=JSON.parse(readFileSync('tools/publication/southern-cultures-work.json','utf8'));
 const culturalKeys=new Set(stage.profiles.map(p=>p.key));
 let checked=0;
 for(const pack of manifest.packs.filter(p=>['merp-rmu-races','merp-rmu-cultures'].includes(p.name))){
  for(const row of pack.sources){
   if(pack.name==='merp-rmu-cultures'&&!culturalKeys.has(row.key))continue;
   const source=await loadCompendiumSource(pack,row);
   for(const lang of ['fr','en']){
    const html=source.localizations[lang].system.description;
    assert.equal((html.match(/class="merp-rmu-creation-summary"/g)||[]).length,1,row.key+' '+lang);
    const heading=html.match(/<h2 class="merp-rmu-summary-heading">([^<]+)<\/h2>/);
    assert.ok(heading,row.key+' '+lang);
    assert.ok(heading[1].endsWith(lang==='fr'?' en quelques lignes':' at a Glance'),row.key+' '+lang);
    checked++;
   }
  }
 }
 assert.equal(checked,48);
});

test('all 21 MERP professions keep canonical names in source and pack locale sync',async()=>{
 const {canonicalSpellProfessionNameForKey}=await import(pathToFileURL(resolve(root,'scripts/merp-rmu/spell-profession-identity.js')).href);
 const pack=manifest.packs.find(p=>p.name==='merp-rmu-professions');
 assert.equal(pack.sources.length,21);
 for(const row of pack.sources){
  const source=await loadCompendiumSource(pack,row);
  const expected=canonicalSpellProfessionNameForKey(row.key);
  assert.ok(expected,row.key);
  const original=clone(source);
  const data=localizeManagedDocument(source.document,source.localizations,'fr');
  assert.equal(data.name,expected,row.key);
  assert.equal(localizeManagedDocument(source.document,source.localizations,'en').name,expected,row.key);
  assert.deepEqual(source,original);
  data._id=row.id;
  data.name=source.localizations.fr.name;
  data.flags??={};data.flags['merp-ui']??={};
  data.flags['merp-ui'].compendiumSourceKey=row.key;
  const plan=planCompendiumLocaleUpdate(data,source.localizations,'fr','Item');
  apply(data,plan);assert.equal(data.name,expected,row.key);
  for(const lang of ['en','fr','en']){
   const next=planCompendiumLocaleUpdate(data,source.localizations,lang,'Item');
   assert.ok(!Object.hasOwn(next.patch,'name'),row.key);
   apply(data,next);assert.equal(data.name,expected,row.key);assert.equal(data._id,row.id);
  }
  assert.equal(source.localizations.fr.name,original.localizations.fr.name,row.key);
 }
});

