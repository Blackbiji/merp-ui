import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const readJSON=path=>JSON.parse(readFileSync(path,'utf8'));
const mod=readJSON('module.json');
assert.equal(mod.id,'merp-ui');
assert.match(mod.version,/^\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?$/);
assert.equal(mod.version,readJSON('package.json').version);
assert.equal(mod.manifest,'https://raw.githubusercontent.com/Blackbiji/merp-ui/main/module.json');
assert.equal(mod.download,`https://github.com/Blackbiji/merp-ui/releases/download/v${mod.version}/merp-ui-${mod.version}.zip`);
assert.equal(mod.packs.length,14);
// Notices remain mandatory; removing an obsolete checklist is not legal clearance.
for(const f of ['README.md','NOTICE.md','LICENSE','docs/USER-GUIDE.md','docs/DEVELOPER-GUIDE.md'])assert.ok(existsSync(f),f);
const notice=readFileSync('NOTICE.md','utf8'), readme=readFileSync('README.md','utf8');
for(const marker of ['Rolemaster Unified (RMU) is a copyrighted and trademarked property of Iron Crown Enterprises Ltd','**descriptive title**','does not challenge','not authorised, licensed, sponsored, affiliated with, or endorsed','ICE cannot authorise a Middle-earth fan publication','non-commercial nature','does not by itself create a licence','Les droits relatifs à **la Terre du Milieu'])assert.ok(notice.includes(marker),`NOTICE missing: ${marker}`);
for(const marker of ['**Rights and naming.**','**Required official products:**'])assert.ok(readme.includes(marker),`README missing: ${marker}`);
for(const marker of ['purely descriptive title','no trademark challenge'])assert.ok(mod.description.includes(marker),`Manifest missing: ${marker}`);
for(const path of [...mod.esmodules,...mod.styles,...mod.languages.map(x=>x.path)])assert.ok(existsSync(path),path);
for(const pack of mod.packs){assert.ok(existsSync(join(pack.path,'CURRENT')),`${pack.name}: CURRENT`);assert.ok(readdirSync(pack.path).some(n=>n.endsWith('.ldb')),`${pack.name}: LevelDB`);}
const manifest=readJSON('source/compendiums/content-sync-manifest.json');
for(const pack of manifest.packs)assert.ok(mod.packs.some(p=>p.name===pack.name),pack.name);
const verify=spawnSync(process.execPath,['tools/publication/verify-compendium-source-catalogs.mjs'],{stdio:'inherit'});assert.equal(verify.status,0,'Canonical/reconstructed source validation failed');
const warg=readJSON('source/creature-lore/warg-v2.0.12.json');assert.equal(warg.schema,'merp-ui/creature-lore/v1');assert.equal(warg.results.length,455);
const groups=new Map();for(const entry of warg.results){const k=entry.loreKey+'/'+(entry.regionKey||entry.cultureKey);const degrees=groups.get(k)||[];degrees.push(entry.outcome);groups.set(k,degrees);assert.ok(entry.creatureKey==='warg'&&typeof entry.text==='string'&&entry.text.length>350,k);}
assert.equal([...groups.keys()].filter(x=>x.startsWith('racial/')).length,60);assert.equal([...groups.keys()].filter(x=>x.startsWith('region/')).length,31);assert.ok([...groups.values()].every(x=>x.length===5&&new Set(x).size===5));
// A fresh, real compaction audit is still required in CI (never synthesize it).
const audit=readJSON('dist/leveldb-compaction-report.json');assert.equal(audit.version,mod.version);assert.equal(audit.packCount,14);assert.equal(audit.identical,true);
assert.equal(audit.packs.length,14);assert.ok(audit.packs.every(p=>p.logical?.entries>0&&/^[a-f0-9]{64}$/.test(p.logical.sha256??'')&&p.physicalAfter?.ldb>=1&&p.physicalAfter?.manifests===1));
assert.ok(audit.savedBytes>8000000,'Compendium rebuild saved less than 8 MB; investigate before publication');
assert.equal(audit.packs.find(p=>p.pack==='merp-rmu-coins')?.logical?.types?.['!items'],6);
assert.equal(audit.packs.find(p=>p.pack==='merp-rmu-herbs')?.logical?.types?.['!items'], manifest.packs.find(p=>p.name==='merp-rmu-herbs').sources.length);
const languageCount=manifest.packs.find(p=>p.name==='merp-rmu-languages').sources.length;
const languageAudit=audit.packs.find(p=>p.pack==='merp-rmu-languages')?.logical?.types;
assert.equal(languageAudit?.['!journal'],languageCount);
assert.equal(languageAudit?.['!journal.pages'],languageCount);
assert.equal(languageAudit?.['!folders'],13);
const bestiary=audit.packs.find(p=>p.pack==='merp-ui-bestiary').logical.types;
assert.equal(bestiary['!journal'],284);
assert.equal(bestiary['!journal.pages'],300);
assert.equal(bestiary['!folders'],26);
assert.ok(mod.packFolders.find(f=>f.packs.includes('merp-ui-creatures')).packs.includes('merp-ui-bestiary'));
const lore=audit.packs.find(p=>p.pack==='merp-ui-lore')?.logical?.types;const creatures=audit.packs.find(p=>p.pack==='merp-ui-creatures')?.logical?.types;
assert.equal(lore?.['!tables.results'],1055);assert.equal(lore?.['!tables'],2);assert.equal(creatures?.['!folders'],26);assert.equal(creatures?.['!actors'],298);assert.equal(creatures?.['!actors.items'],55);
console.log(`MERP-ui ${mod.version}: 624 sources, 14 packs (including 6 coin Items) and creature records verified.`);
