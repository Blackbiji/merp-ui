import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {canonicalLoreMetadata,resolveLoreNarrative,needsWargRacialTranslation} from '../scripts/merp-rmu/creature-lore-localizations.js';
import {planWargLoreNormalization,approvedCatalogue} from '../tools/publication/normalize-warg-lore.mjs';
const records=process.env.MERP_LORE_FIXTURE ? JSON.parse(readFileSync(process.env.MERP_LORE_FIXTURE,'utf8')) : await (async()=>{
  const {ClassicLevel}=await import('classic-level');
  const db=new ClassicLevel('packs/merp-ui-lore',{keyEncoding:'utf8',valueEncoding:'utf8',createIfMissing:false});
  const result=[];await db.open();
  try {for await(const [key,value] of db.iterator())result.push({key,doc:JSON.parse(value)});}finally{await db.close();}
  return result;
})();
const rows=records.filter(({doc})=>doc.flags?.['merp-ui']?.creatureLoreTable||doc.flags?.['merp-ui']?.creatureLoreEntry);
const metadata=doc=>doc.flags?.['merp-ui']?.creatureLoreEntry;
const plan=planWargLoreNormalization(rows), edits=new Map(plan.ops.map(x=>[x.key,x.doc]));
const migrated=rows.map(r=>({...r,doc:edits.get(r.key)??r.doc}));
test('Native linked results, original data and identifiers remain intact',()=>{
  assert.deepEqual(plan.counts,{wolf:535,warg:520});
  assert.equal(plan.available,520);assert.equal(plan.pending,0);assert.equal(plan.partial,0);assert.equal(plan.racialApproved,60);assert.equal(plan.arthedainPendingReview,5);
  let originalEnglish=0,originalNotes=0,racial=0;
  for(const row of rows){
    const old=row.doc,next=edits.get(row.key)??old;
    if(row.key.startsWith('!tables.results!')){
      const a=metadata(old),b=metadata(next);
      if(a.creatureKey==='wolf')assert.equal(next,old);
      else{
        assert.equal(b.schemaVersion,3);assert.deepEqual(b.localizations.fr,a.localizations.fr);
        assert.equal(b.editorialStatus,a.editorialStatus);assert.equal(b.reliability,a.reliability);
        assert.equal(b.englishTranslationStatus,'available');assert.equal(next.description,b.localizations.en.text);assert.equal(b.gmNote,b.localizations.en.gmNote);
        const stripped=structuredClone(next);stripped.flags['merp-ui'].creatureLoreEntry=a;stripped.description=old.description;
        assert.deepEqual(stripped,old);
        if(a.loreKind==='racial'){
          const g=approvedCatalogue.groups[a.raceKey],e=g.outcomes[a.outcome];
          assert.equal(next.description,e.text);assert.equal(b.gmNote,g.gmNote);assert.equal(b.englishEditorialStatus,'approved');racial++;
        }else{
          assert.equal(next.description,old.description);originalEnglish++;
          if(a.regionKey!=='region-arthedain'){assert.equal(b.gmNote,a.gmNote);originalNotes++;}
        }
      }
    }else{
      assert.deepEqual(next.results,old.results);assert.equal(next.formula,old.formula);
      assert.equal(next._id,old._id);
      const f=next.flags['merp-ui'].creatureLoreTable;
      assert.equal(f.gmOnly,true);assert.equal(f.locales.en,true);
    }
  }
  assert.equal(originalEnglish,460);assert.equal(originalNotes,455);assert.equal(racial,60);
  assert.equal(planWargLoreNormalization(migrated).ops.length,0);
});
test('2,110 bilingual resolutions: runtime legacy overlay equals permanent migration',()=>{
  let count=0,racial=0,arthedain=0;
  for(const row of rows){
    if(!row.key.startsWith('!tables.results!'))continue;
    const doc=row.doc,m=metadata(doc),snapshot=JSON.stringify(m),next=edits.get(row.key)??doc,b=metadata(next);
    const fr=resolveLoreNarrative(m,doc.description,'fr');
    const en=resolveLoreNarrative(m,doc.description,'en',approvedCatalogue,doc._id);
    assert.equal(fr.text,m.localizations.fr.text);assert.equal(fr.gmNote,m.localizations.fr.gmNote);
    assert.equal(fr.fallbackLanguage,null);assert.equal(fr.gmNoteFallbackLanguage,null);
    assert.equal(en.fallbackLanguage,null);assert.equal(en.gmNoteFallbackLanguage,null);
    assert.ok(en.text.length>150&&en.gmNote.length>20);
    assert.deepEqual(en,resolveLoreNarrative(b,next.description,'en'));
    assert.deepEqual(fr,resolveLoreNarrative(b,next.description,'fr'));
    if(m.creatureKey==='warg'&&m.loreKind==='racial'){
      const g=approvedCatalogue.groups[m.raceKey];assert.equal(en.text,g.outcomes[m.outcome].text);assert.equal(en.gmNote,g.gmNote);racial++;
    }
    if(m.creatureKey==='warg'&&m.regionKey==='region-arthedain'){
      assert.notEqual(en.gmNote,fr.gmNote);assert.equal(b.editorialStatus,'pending-English-translation-review');arthedain++;
    }
    assert.equal(JSON.stringify(m),snapshot);count+=2;
  }
  assert.equal(count,2110);assert.equal(racial,60);assert.equal(arthedain,5);
});
test('Wrong source, wrong result ID and missing translation are never silently accepted',()=>{
  const doc=rows.find(r=>metadata(r.doc)?.creatureKey==='warg'&&metadata(r.doc)?.loreKind==='racial').doc;
  const meta=structuredClone(metadata(doc));
  // Recreate legacy source even when the test runs against a rebuilt pack.
  meta.schemaVersion=2;meta.englishTranslationStatus='not-available';delete meta.localizations.en;
  meta.gmNote=meta.localizations.fr.gmNote;
  assert.ok(needsWargRacialTranslation(meta));
  assert.equal(resolveLoreNarrative(meta,meta.localizations.fr.text,'en').fallbackLanguage,'fr');
  assert.throws(()=>canonicalLoreMetadata(meta,meta.localizations.fr.text,approvedCatalogue,'bad-result-id'),/source mismatch/);
  const bad=structuredClone(approvedCatalogue);delete bad.groups[meta.raceKey].outcomes[meta.outcome];
  assert.throws(()=>canonicalLoreMetadata(meta,meta.localizations.fr.text,bad,doc._id),/source mismatch/);
  meta.localizations.fr.text+=' changed';
  assert.throws(()=>canonicalLoreMetadata(meta,meta.localizations.fr.text,approvedCatalogue,doc._id),/source mismatch/);
});
