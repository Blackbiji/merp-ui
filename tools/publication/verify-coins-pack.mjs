#!/usr/bin/env node
import {extractPack} from '@foundryvtt/foundryvtt-cli';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'merp-coins-extract-'));
try {
 await extractPack('packs/merp-rmu-coins',dir,{documentType:'Item',yaml:false});
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const actual=readdirSync(dir,{recursive:true}).filter(p=>p.endsWith('.json')).map(p=>read(join(dir,p)));
 const expected=readdirSync('source/coins').filter(p=>p.endsWith('.json')).map(p=>read(join('source/coins',p)));
 assert.equal(actual.length,6);
 assert.equal(expected.length,6);
 for(const coin of expected) {
  const match=actual.find(x=>x._id===coin._id);
  assert.ok(match,'Missing coin '+coin.name);
  for(const key of ['name','type','img','sort','folder','ownership','flags','system','effects'])assert.deepEqual(match[key],coin[key],coin.name+' '+key);
 }
 console.log('Official Foundry CLI extraction: all six coins retain their source IDs, rates, weight and item data.');
} finally {rmSync(dir,{recursive:true,force:true});}
