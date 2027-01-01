#!/usr/bin/env node
/** Build the reduced Foundry distribution. Canonical editorial sources are
 * kept in Git, never copied to the installable ZIP. No pack is mutated here. */
import assert from 'node:assert/strict';
import { existsSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { compactStagedCatalogues } from './compact-catalogues.mjs';
const root=process.cwd();
const mod=JSON.parse(readFileSync('module.json','utf8'));
const pkg=JSON.parse(readFileSync('package.json','utf8'));
const expectedName=`merp-ui-${mod.version}.zip`;
const output=resolve(root,'dist',expectedName);
const roots=['module.json','README.md','LICENSE','NOTICE.md','CHANGELOG.md'];
const dirs=['assets','data','docs','fonts','lang','packs','scripts','source','styles','templates','translations'];
const docs=new Set(['docs/USER-GUIDE.md','docs/DEVELOPER-GUIDE.md']);
const syncManifest='source/compendiums/content-sync-manifest.json';
const canonical=JSON.parse(readFileSync(syncManifest,'utf8'));
const editorial=new Set(canonical.packs.map(p=>`source/compendiums/${p.name}`));
const developmentData = new Set([
  'data/merp-rmu/descriptions-audit.json',
  'data/merp-rmu/talents-flaws.json', // superseded by talents-flaws-v2
  'translations/translation-glossary.fr.json'
]);
const excluded=p=>{
  if(developmentData.has(p) || /^translations\/[^/]+\/source(?:\/|$)/.test(p))return true;
  // Omit transient LevelDB locks and diagnostics, preserving numbered WAL files.
  if(p.startsWith('packs/') && ['LOCK','LOG','LOG.old'].includes(p.split('/').pop()))return true;
  if(/(?:^|\/)(?:\.DS_Store|Thumbs\.db|desktop\.ini|\.gitkeep)$/i.test(p)||/\.(?:zip|bak|old|tmp|pyc)$/i.test(p)) return true;
  if(p==='source/coins'||p.startsWith('source/coins/'))return true;
  if(p==='source/creature-lore'||p.startsWith('source/creature-lore/'))return true;
  if([...editorial].some(dir=>p===dir||p.startsWith(dir+'/')))return true;
  if(p.startsWith('docs/')&&!docs.has(p))return true;
  return false;
};
const command=(bin,args,opts={})=>{
  const r=spawnSync(bin,args,{encoding:'utf8',maxBuffer:8*1024*1024,...opts});
  assert.equal(r.status,0,`${bin}: ${r.error?.message||r.stderr||r.stdout}`);return r.stdout;
};
// A stable installable archive must never contain a mechanical-only cultural preview.
command('python3',['tools/publication/apply-southern-cultures.py','--require-editorial','--check'],{stdio:'inherit'});
assert.equal(mod.id,'merp-ui');assert.equal(mod.version,pkg.version);
assert.match(mod.version,/^\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?$/);
assert.equal(mod.download,`https://github.com/Blackbiji/merp-ui/releases/download/v${mod.version}/${expectedName}`);
assert.equal(mod.packs.length,14);
for(const pack of mod.packs){
  const path=resolve(root,pack.path);assert.ok(path.startsWith(root+sep));
  assert.ok(existsSync(join(path,'CURRENT')),`${pack.name}: missing CURRENT`);
  assert.ok(readdirSync(path).some(n=>n.endsWith('.ldb')),`${pack.name}: missing LevelDB`);
}
for(const path of [...mod.esmodules,...mod.styles,...mod.languages.map(x=>x.path),...docs])assert.ok(existsSync(path),`Missing ${path}`);
mkdirSync(resolve(root,'dist'),{recursive:true});assert.ok(!existsSync(output),`Refusing overwrite: ${output}`);
const stage=mkdtempSync(join(tmpdir(),'merp-ui-release-'));
try{
  for(const file of roots)cpSync(file,join(stage,file));
  for(const dir of dirs){
    if(dir==='templates'&&!existsSync(dir))continue;
    assert.ok(existsSync(dir),`Missing runtime directory: ${dir}`);
    cpSync(dir,join(stage,dir),{recursive:true,filter:src=>!excluded(relative(root,resolve(src)).split(sep).join('/'))});
  }
  compactStagedCatalogues(stage);
  // Verify all 624 original documents through the runtime loader on the
  // staged distribution, including the compacted catalogues and exclusions.
  command(process.execPath,['tools/publication/verify-compendium-source-catalogs.mjs',stage],{stdio:'inherit'});
  const selected=[...roots,...dirs.filter(d=>existsSync(join(stage,d)))];
  command('zip',['-q','-r','-9','-X','-D',output,...selected],{cwd:stage});
  command('unzip',['-tq',output]);
  const entries=command('unzip',['-Z1',output]).trim().split(/\r?\n/).filter(e=>!e.endsWith('/'));
  for(const file of [...roots,...docs,syncManifest,'source/compendiums/manifest.json','source/creatures/actors/wolf.json','source/creatures/actors/warg.json'])assert.ok(entries.includes(file),`ZIP missing ${file}`);
  for(const pack of mod.packs){assert.ok(entries.includes(`${pack.path}/CURRENT`));assert.ok(entries.some(e=>e.startsWith(`${pack.path}/`)&&e.endsWith('.ldb')));}
  assert.ok(entries.includes('data/merp-rmu/languages-v1.json'),'ZIP missing language catalogue');
  for(const pack of canonical.packs.filter(p=>!['merp-rmu-languages','merp-rmu-herbs'].includes(p.name)))assert.ok(entries.includes(`data/merp-rmu/compendium-sources/${pack.name}.json`));
  assert.ok(!entries.some(e=>excluded(e)||/^(?:\.git|\.github|tools|tests|node_modules|dist)\//.test(e)),'Development or editorial files in ZIP');
  console.log(JSON.stringify({file:output,version:mod.version,files:entries.length,bytes:statSync(output).size,sha256:createHash('sha256').update(readFileSync(output)).digest('hex')},null,2));
}catch(error){rmSync(output,{force:true});throw error;}finally{rmSync(stage,{recursive:true,force:true});}
