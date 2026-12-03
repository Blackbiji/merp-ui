import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(path,'utf8');
const wolf = JSON.parse(read('source/creatures/actors/wolf.json'));
const warg = JSON.parse(read('source/creatures/actors/warg.json'));
const script = read('scripts/merp-rmu/creature-lore.js');
const locale = read('scripts/merp-rmu/creature-localization.js');
const module = JSON.parse(read('module.json'));

test('the working creature localiser remains installed across release versions', () => {
  assert.match(script,/import \{ installCreatureActorLocalisation \} from '\.\/creature-localization\.js';/);
  assert.match(script,/installCreatureActorLocalisation\(\)/);
  assert.ok(!script.includes('DialogV2.alert'));
  assert.ok(script.includes('DialogV2.prompt'));
  assert.ok(script.includes('fallbackLanguage'));
  assert.ok(locale.includes('const CREATURE_NAMES = Object.freeze'));
  assert.ok(locale.includes("fr:'Loup', en:'Wolf'"));
  assert.ok(locale.includes("fr:'Ouargue', en:'Warg'"));
  assert.ok(locale.includes('function showActorName'));
  assert.ok(locale.includes('function refreshOpenSheets'));
  assert.ok(!locale.includes('original creature localiser'));
});
test('Culture post-write audit skips unsupported RMU editorial field only', async () => {
  const {planSourceDocumentUpdate} = await import('../scripts/merp-rmu/content-sync.js');
  const previous = globalThis.foundry;
  globalThis.foundry = {utils: {deepClone: structuredClone}};
  try {
    const source = {key:'culture-test', document:{name:'Culture', type:'culture', system:{
      culture:'Canonical culture', description:'New description', cultureRanks:{Test:2}
    }}};
    const row = {key:source.key, hash:'test'};
    const current = {name:'Culture', type:'culture', system:{description:'Old description', cultureRanks:{Test:1}}, flags:{}};
    const plan = system => planSourceDocumentUpdate(
      {toObject:()=>({...current,system}), name:current.name, flags:current.flags},
      source,row,'merp-rmu-cultures','en'
    ).patch;
    const absent = plan(current.system);
    assert.ok(!Object.hasOwn(absent,'system.culture'));
    assert.equal(absent['system.description'],'New description');
    assert.equal(absent['system.cultureRanks.Test'],2);
    assert.equal(plan({...current.system,culture:'Legacy'})['system.culture'],'Canonical culture');
  } finally {
    if (previous === undefined) delete globalThis.foundry;
    else globalThis.foundry = previous;
  }
});
test('Wolf/Warg share image and token artwork, preserving Warg combat token settings', () => {
  assert.equal(warg.img,wolf.img);
  assert.equal(warg.prototypeToken.texture.src,wolf.prototypeToken.texture.src);
  assert.equal(warg.prototypeToken.disposition,-1);
  assert.equal(warg.prototypeToken.width,2);
  assert.equal(warg.prototypeToken.height,2);
  assert.equal(warg.prototypeToken.name,'Warg');
  assert.equal(warg.items.length,28);
  assert.equal(wolf.items.length,27);
  assert.deepEqual(Object.keys(warg.flags['merp-ui'].creatureLore.lore).sort(),['racial','region']);
  assert.equal(warg.system.description.includes('data-merp-ui-lore="historic"'),false);
});
