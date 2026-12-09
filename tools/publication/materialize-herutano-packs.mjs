import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ClassicLevel } from 'classic-level';
const manifest=JSON.parse(readFileSync('source/compendiums/content-sync-manifest.json','utf8'));
const rows=manifest.packs.find(p=>p.name==='merp-rmu-spell-lists').sources.filter(r=>r.key.startsWith('herutano-'));
if(rows.length!==8)throw Error('Unexpected Herutano source count');
const db=new ClassicLevel('packs/merp-rmu-spell-lists',{keyEncoding:'utf8',valueEncoding:'utf8'});
await db.open();
try {
 for(const row of rows){
  const raw=readFileSync(row.file);
  if(createHash('sha256').update(raw).digest('hex')!==row.hash)throw Error('Source hash mismatch '+row.key);
  const src=JSON.parse(raw);
  const key='!items!'+row.id;
  const doc=JSON.parse(await db.get(key));
  const f=doc.flags?.['merp-ui']??{};
  if(doc._id!==row.id || (f.compendiumSourceKey??f.key)!==row.key)throw Error('Identity mismatch '+row.key);
  const canonical=src.document,lang=f.compendiumBuildLanguage==='fr'?'fr':'en',locale=src.localizations[lang];
  const old=doc.system.spells;
  if(old.length!==canonical.system.spells.length||old.some((s,i)=>s.level!==canonical.system.spells[i].level))throw Error('Level mismatch '+row.key);
  doc.name=locale.name;
  doc.system={...doc.system,...canonical.system,...locale.system,spells:canonical.system.spells};
  doc.flags['merp-ui']={...f,...canonical.flags['merp-ui'],compendiumLocalizations:src.localizations,compendiumSourceHash:row.hash};
  await db.put(key,JSON.stringify(doc));
 }
}finally{await db.close();}
console.log('Herutano: eight source-driven seed-pack records materialized');
