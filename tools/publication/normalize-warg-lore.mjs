#!/usr/bin/env node
/** Offline release stage: after Wolf bilingual upgrade and before compaction.
 * Retain all Foundry IDs, original French fields, reliability and roll ranges.
 * The English source catalogue contains the 60 author-approved translations.
 */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {canonicalLoreMetadata} from '../../scripts/merp-rmu/creature-lore-localizations.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const approvedCatalogue=JSON.parse(readFileSync(new URL('../../data/merp-rmu/warg-racial-lore-en.json',import.meta.url),'utf8'));
const outcomes=['absoluteFailure','failure','partialSuccess','success','absoluteSuccess'];
export function planWargLoreNormalization(records,catalogue=approvedCatalogue) {
  assert.equal(catalogue.schemaVersion,1);assert.equal(catalogue.creatureKey,'warg');
  assert.equal(Object.keys(catalogue.groups).length,12);
  for(const g of Object.values(catalogue.groups))assert.deepEqual(Object.keys(g.outcomes).sort(),[...outcomes].sort());
  const parents=records.filter(r=>r.key.startsWith('!tables!'));
  const children=records.filter(r=>r.key.startsWith('!tables.results!'));
  assert.equal(parents.length,2);assert.equal(children.length,1055);assert.equal(records.length,1057);
  const rows=new Map(records.map(r=>[r.key,r]));assert.equal(rows.size,records.length);
  const seen=new Set(),counts={wolf:0,warg:0},racialSeen=new Set();
  const ops=[];let available=0,arthedainPendingReview=0;
  for(const parent of parents){
    const doc=parent.doc, flag=doc.flags?.['merp-ui']?.creatureLoreTable, creature=flag?.creatureKey;
    assert.ok(['wolf','warg'].includes(creature));assert.equal(parent.key,'!tables!'+doc._id);
    assert.equal(doc.results.length,creature==='wolf'?535:520);assert.equal(doc.formula,'1d'+doc.results.length);
    for(const id of doc.results){
      const key='!tables.results!'+doc._id+'.'+id;
      assert.ok(!seen.has(key));seen.add(key);const child=rows.get(key);assert.ok(child,key);assert.equal(child.doc._id,id);
      const meta=child.doc.flags?.['merp-ui']?.creatureLoreEntry;
      assert.equal(meta.creatureKey,creature);counts[creature]++;
      if(creature==='wolf'){
        assert.ok(meta.localizations.fr.text&&meta.localizations.fr.gmNote&&meta.localizations.en.text&&meta.localizations.en.gmNote);
        continue;
      }
      const normalized=canonicalLoreMetadata(meta,child.doc.description,catalogue,id),loc=normalized.localizations;
      assert.equal(normalized.schemaVersion,3);assert.ok(loc.fr.text&&loc.fr.gmNote);
      assert.deepEqual(loc.fr,meta.localizations.fr);assert.equal(normalized.editorialStatus,meta.editorialStatus);
      assert.equal(normalized.englishTranslationStatus,'available');assert.ok(loc.en.text&&loc.en.gmNote);available++;
      if(meta.loreKind==='racial'){
        const g=catalogue.groups[meta.raceKey],row=g?.outcomes[meta.outcome],identity=meta.raceKey+'/'+meta.outcome;
        assert.ok(row&&!racialSeen.has(identity));racialSeen.add(identity);
        assert.equal(row.resultId,id);assert.equal(sha(loc.fr.text),row.sourceFrSha256);assert.equal(sha(loc.fr.gmNote),g.sourceNoteSha256);
        assert.equal(loc.en.text,row.text);assert.equal(loc.en.gmNote,g.gmNote);assert.equal(normalized.englishEditorialStatus,'approved');
      }else{
        assert.equal(loc.en.text,child.doc.description,'Historical English narrative changed: '+key);
        if(meta.regionKey==='region-arthedain'){
          assert.equal(normalized.editorialStatus,'pending-English-translation-review');arthedainPendingReview++;
        }else if(meta.schemaVersion===2)assert.equal(loc.en.gmNote,meta.gmNote,'Historical English GM note changed: '+key);
      }
      const next=structuredClone(child.doc);
      // Match the native Wolf convention: legacy fields are English, both
      // locales remain explicit. Do not lose the original French GM note.
      next.description=loc.en.text;
      next.flags['merp-ui'].creatureLoreEntry={...normalized,gmNote:loc.en.gmNote};
      if(JSON.stringify(next)!==JSON.stringify(child.doc))ops.push({key,doc:next});
    }
    if(creature==='warg'){
      const next=structuredClone(doc),f=next.flags['merp-ui'].creatureLoreTable;
      f.schemaVersion=3;f.locales={...f.locales,fr:true,en:true};
      if(JSON.stringify(next)!==JSON.stringify(doc))ops.push({key:parent.key,doc:next});
    }
  }
  assert.equal(seen.size,1055);assert.deepEqual(counts,{wolf:535,warg:520});
  assert.equal(available,520);assert.equal(racialSeen.size,60);assert.equal(arthedainPendingReview,5);
  return {ops,counts,available,pending:0,partial:0,racialApproved:racialSeen.size,arthedainPendingReview};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  assert.equal(process.env.CI,'true','Offline CI guard required');
  assert.equal(process.env.MERPUI_OFFLINE_PACK_COMPACTION,'1','Offline pack guard required');
  const {ClassicLevel}=await import('classic-level');
  const db=new ClassicLevel('packs/merp-ui-lore',{keyEncoding:'utf8',valueEncoding:'utf8',createIfMissing:false});
  await db.open();
  try{
    const original=[];for await(const [key,raw] of db.iterator())original.push({key,raw,doc:JSON.parse(raw)});
    const plan=planWargLoreNormalization(original),updates=new Map(plan.ops.map(x=>[x.key,JSON.stringify(x.doc)]));
    if(plan.ops.length)await db.batch(plan.ops.map(x=>({type:'put',key:x.key,value:updates.get(x.key)})));
    let checked=0;const prior=new Map(original.map(x=>[x.key,x.raw])),after=[];
    for await(const [key,raw] of db.iterator()){
      assert.equal(raw,updates.get(key)??prior.get(key),key);after.push({key,doc:JSON.parse(raw)});checked++;
    }
    assert.equal(checked,original.length);assert.equal(planWargLoreNormalization(after).ops.length,0);
    console.log(JSON.stringify({updated:plan.ops.length,wolfUnchanged:true,available:plan.available,pending:plan.pending,partial:plan.partial,racialApproved:plan.racialApproved,arthedainPendingReview:plan.arthedainPendingReview,checked}));
  }finally{await db.close();}
}
