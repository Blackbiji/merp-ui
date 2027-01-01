import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveBestiary,bestiaryField} from '../scripts/merp-rmu/bestiary-core.js';
import {loreIndex,fieldLabels} from '../scripts/merp-rmu/bestiary-index.js';

const catalogs=JSON.parse(readFileSync('editorial/lore/bestiary.json','utf8'));
const entries=Object.entries(loreIndex);
test('Every skill name works in either language and points to a complete private catalogue',()=>{
  assert.equal(entries.length,281);
  assert.deepEqual(Object.keys(catalogs.scenes).sort(),Object.keys(loreIndex).sort());
  for(const [subject,entry] of entries) {
    for(const f of [entry.primary,...entry.related]) {
      for(const value of [f,...fieldLabels[f]])assert.equal(bestiaryField(subject,value),f);
      assert.equal(catalogs.fields[f].length,6);
    }
    assert.equal(bestiaryField(subject,'Unrelated'),null);
    if(entry.parent)assert.equal(loreIndex[entry.parent].named,false);
  }
});
test('Skills, ranks, identity and visibility remain independent across the bestiary',()=>{
  for(const [subject,{primary,related,named,parent}] of entries)for(const lang of ['fr','en']){
    const scene=catalogs.scenes[subject],loc=Number(lang==='en');
    const run=options=>resolveBestiary({catalogs,subject,specialty:primary,ranks:21,lang,outcome:'absoluteSuccess',...options});
    const defaultText=run({});
    assert.equal(defaultText.named,false);
    assert.equal(defaultText.knownKeys.length,5);
    assert.ok(defaultText.text.includes(scene.v[loc]));
    if(named){
      assert.ok(!defaultText.text.includes(scene.f[loc]));
      assert.ok(!defaultText.text.includes(scene.id[loc]));
      assert.ok(run({allowName:true}).text.includes(scene.f[loc]));
      assert.ok(run({allowName:true}).text.includes(scene.id[loc]));
      if(parent)assert.ok(defaultText.text.includes(catalogs.scenes[parent].id[loc]));
    }
    const dark=run({visibility:'obscured',allowName:true});
    assert.equal(dark.named,false);
    assert.ok(dark.text.includes(scene.n[loc]));
    assert.ok(!dark.text.includes(scene.v[loc]));
    const sage=run({mode:'tiers'});
    assert.ok(sage.identified);
    assert.ok(!sage.text.includes(scene.v[loc]));
    assert.equal(run({mode:'tiers',visibility:'obscured'}).identified,false);
    assert.equal(run({mode:'roll',outcome:'failure'}).identified,false);
    assert.equal(run({mode:'roll'}).knownKeys.length,0);
    assert.ok(!run({visibility:'obscured',outcome:'failure'}).identified);
    assert.ok(run({outcome:'failure'}).identified);
    const no=run({specialty:'Unrelated'});
    assert.equal(no.knownKeys.length+no.observedKeys.length,0);
    const fail=run({outcome:'absoluteFailure',ranks:7});
    assert.equal(fail.knownKeys.length,2);
    assert.equal(fail.needsReview,true);
    assert.ok(fail.falseLead&&!fail.safeText.includes(fail.falseLead));
    for(const specialty of related){
      assert.ok(!run({specialty,outcome:'success'}).identified);
      const broad=run({specialty,allowName:true});
      assert.ok(broad.identified&&!broad.named);
    }
  }
});
