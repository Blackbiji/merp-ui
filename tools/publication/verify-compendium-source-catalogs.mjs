#!/usr/bin/env node
// Exercise the actual runtime decoder; never validate a separate reconstruction.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
const root = process.cwd();
const runtimeRoot = resolve(process.argv[2] ?? root);
const read = path => readFileSync(resolve(root, path));
const json = path => JSON.parse(read(path));
const canonical = json('source/compendiums/content-sync-manifest.json');
assert.match(canonical.fingerprint, /^[a-f0-9]{64}$/);
assert.equal(createHash('sha256').update(JSON.stringify(canonical.packs)).digest('hex'),canonical.fingerprint);
assert.equal(canonical.packs.length, 9);
const expectedPacks = new Map(Object.entries({'merp-rmu-races':12,'merp-rmu-cultures':72,'merp-rmu-professions':21,'merp-rmu-skills':8,'merp-rmu-spell-lists':37,'merp-rmu-talents-flaws':86,'merp-rmu-herbs':334,'merp-rmu-languages':41,'merp-rmu-rules':13}));
const reads = new Map();
globalThis.foundry = {utils:{deepClone:structuredClone}};
globalThis.fetch = async path => {
  assert.ok(path.startsWith('modules/merp-ui/'), path);
  const relative = path.slice('modules/merp-ui/'.length);
  assert.ok(!relative.startsWith('source/compendiums/merp-rmu-'), `Runtime tried individual source: ${relative}`);
  const runtimePath = resolve(runtimeRoot, relative);
  assert.ok(runtimePath.startsWith(runtimeRoot+sep));
  reads.set(relative,(reads.get(relative)||0)+1);
  return {ok:true,json:async()=>JSON.parse(readFileSync(runtimePath,'utf8'))};
};
const {loadCompendiumSource,loadCompendiumSourceManifest} = await import('../../scripts/merp-rmu/content-sync.js');
const manifest = await loadCompendiumSourceManifest();
assert.deepEqual(manifest, canonical);
const ids = new Set(); const seenPacks = new Set(); let count=0;
for (const pack of manifest.packs) {
  assert.ok(expectedPacks.has(pack.name) && !seenPacks.has(pack.name), pack.name);
  seenPacks.add(pack.name);
  assert.equal(pack.sources.length, expectedPacks.get(pack.name),pack.name);
  const actual = readdirSync(resolve(root,'source/compendiums',pack.name)).filter(x=>x.endsWith('.json')).sort();
  assert.deepEqual(actual,pack.sources.map(row=>`${row.key}.json`).sort(),`${pack.name}: unindexed source`);
  for (const row of pack.sources) {
    assert.equal(row.file,`source/compendiums/${pack.name}/${row.key}.json`);
    const bytes=read(row.file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.hash, row.file);
    const source=JSON.parse(bytes);
    assert.equal(source.key,row.key);
    assert.ok(!ids.has(`${pack.name}:${row.id}`)); ids.add(`${pack.name}:${row.id}`);
    const reconstructed=await loadCompendiumSource(pack,row);
    assert.deepEqual(reconstructed,source,`Lossless reconstruction failed: ${row.file}`);
    if (pack.name==='merp-rmu-races') for(const lang of ['fr','en']) assert.ok(source.localizations?.[lang]?.system?.description?.length>100,`${row.key}: ${lang}`);
    if (pack.name==='merp-rmu-talents-flaws' && ['dunedain-western-endurance','dunedain-disease-resistance','dunedain-longevity'].includes(row.key)) for(const lang of ['fr','en']) {assert.ok(source.localizations?.[lang]?.name);assert.ok(source.localizations?.[lang]?.system?.description);}
    if (pack.name==='merp-rmu-languages') {
      assert.equal(source.sourceFile,'data/merp-rmu/languages-v1.json');
      assert.equal(source.compendiumFolderKeyPath.length,1);
      for (const locale of ['fr','en']) {
        assert.equal(source.compendiumFolderPath[locale].length,1);
        const html=source.localizations[locale].pages[0].text.content;
        assert.equal((html.match(/<h3><strong>/g)||[]).length,3,row.key);
        assert.ok(!html.includes('merp-rmu-language-notes'),row.key);
        assert.ok(html.length>600,row.key);
      }
    }
    if (pack.name==='merp-rmu-herbs' && source.document.flags?.['merp-ui']?.botanicalReference) {
      for (const locale of ['fr','en']) {
        const notes=source.localizations[locale].system.notes;
        assert.ok(notes.includes(locale==='fr'?'Habitat et recherche':'Habitat and gathering'),row.key);
        assert.ok(notes.includes(locale==='fr'?'Caractéristiques sensorielles':'Sensory characteristics'),row.key);
      }
      if (source.document.flags['merp-ui'].rmUConversionStatus==='pending') assert.deepEqual(source.document.system.effects,[],row.key);
    }
    count++;
  }
}
assert.equal(count,624);
assert.equal(seenPacks.size,expectedPacks.size);
assert.ok([...reads.values()].every(n=>n===1),'Redundant runtime catalogue read');
console.log(JSON.stringify({documents:count,packs:seenPacks.size,reads:Object.fromEntries(reads),identical:true},null,2));

