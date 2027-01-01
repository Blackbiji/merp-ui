import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ClassicLevel } from 'classic-level';
import { queueCompendiumMaintenance } from '../scripts/merp-rmu/compendium-content.js';

const journalId = 'MerpSkillChecks2';
const moduleId = 'MerpModules0231x';
const guide = JSON.parse(readFileSync('editorial/skill-checks.json'));
const manifest = JSON.parse(readFileSync('module.json'));

async function readRules(t) {
  const temp = mkdtempSync(join(tmpdir(), 'merp-ui-skill-checks-'));
  t.after(() => rmSync(temp, { recursive:true, force:true }));
  cpSync('packs/merp-rmu-rules', join(temp, 'rules'), { recursive:true });
  const db = new ClassicLevel(join(temp,'rules'), { valueEncoding:'json', createIfMissing:false });
  try {
    const data = new Map(await db.iterator().all());
    const docs = new Map();
    for (const [key, record] of data) {
      if (!key.startsWith('!journal!')) continue;
      const pages = record.pages.map(id => data.get('!journal.pages!' + record._id + '.' + id));
      docs.set(record._id, {...record, pages});
    }
    return docs;
  } finally {
    await db.close();
  }
}

function checkGuide(doc, lang) {
  assert.equal(doc.name, guide[lang].name);
  for (const [index, page] of guide[lang].pages.entries()) {
    const id = 'MerpSkillsPg' + String(index + 1).padStart(4,'0');
    const actual = doc.pages.find(p => p._id === id);
    assert.equal(actual.name, page.name);
    assert.equal(actual.text.content, page.text.content);
    assert.equal(actual.title.show, false);
    assert.match(page.name, new RegExp('^' + (index + 1) + ' '));
    assert.ok(page.text.content.includes('<h1>' + page.name + '</h1>'));
  }
}

test('The public rules pack includes five bilingual chapters and the optional private tables remain restricted', async t => {
  const entries = await readRules(t);
  const permissions = name => manifest.packs.find(pack => pack.name === name).ownership;
  for (const role of ['PLAYER','TRUSTED']) {
    assert.equal(permissions('merp-rmu-rules')[role], 'OBSERVER');
    assert.equal(permissions('merp-ui-lore')[role], 'NONE');
  }
  assert.equal(guide.fr.name,'Les tests de compétences');
  assert.equal(guide.en.name,'Skill Checks');
  assert.equal(guide.fr.pages.length,5);
  assert.equal(guide.en.pages.length,5);
  const doc = entries.get(journalId);
  assert.equal(doc.ownership.default,2);
  assert.equal(doc.pages.length,5);
  assert.equal(doc.flags['merp-ui'].compendiumPack,'merp-rmu-rules');
  assert.deepEqual(doc.flags['merp-ui'].compendiumLocalizations,guide);
  assert.deepEqual(doc.flags['merp-ui'].compendiumLocalizationPageIds,doc.pages.map(page => page._id));
  for (const lang of ['fr','en']) {
    assert.ok(guide[lang].pages[3].text.content.includes('−28'));
    assert.ok(guide[lang].pages[3].text.content.includes('−40'));
  }
  checkGuide(doc,'fr');
  assert.equal(entries.get(moduleId).pages[0]._id, 'MerpModGuide0231');
});

test('Upgrading an existing world localises both guides on ready and changing language only writes changed pages', async t => {
  const entries = await readRules(t);
  const doc = entries.get(journalId);
  const original = structuredClone(doc);
  // A GM can add a page or change ordering. Only built-in page IDs are managed.
  const addition = { _id:'CustomPage000001', name:'Notes', text:{content:'Personal notes'} };
  doc.pages.reverse();
  doc.pages.splice(1,0,structuredClone(addition));
  const order = doc.pages.map(p => p._id);
  const locks = [], writes = [], callbacks = new Map();
  const hooks = (name, fn) => callbacks.set(name,[...(callbacks.get(name) || []), fn]);
  const pack = {
    collection:'merp-ui.merp-rmu-rules', documentName:'JournalEntry', locked:true,
    configure({locked}) { this.locked=locked;locks.push(locked); },
    getIndex:()=>entries.values(),
    getDocument(id) {
      assert.ok([moduleId,journalId].includes(id), 'Unrelated entry read: ' + id);
      return {id, flags:entries.get(id).flags, toObject:()=>structuredClone(entries.get(id)),
        update(patch) { assert.equal(pack.locked,false);Object.assign(entries.get(id),patch); }};
    }
  };
  let language='en';
  globalThis.Hooks={on:hooks,once:hooks};
  globalThis.ui={};
  globalThis.foundry={utils:{deepClone:structuredClone}};
  globalThis.game={
    user:{id:'gm',isGM:true},users:{activeGM:{id:'gm'}},
    // No sync fingerprint changes or first-run prompts are needed.
    settings:{get:(mod,key)=>key==='contentLanguage'?language:true},
    packs:new Map([[pack.collection,pack]])
  };
  globalThis.JournalEntryPage={updateDocuments(changes,{parent,render}){
    assert.equal(pack.locked,false);
    assert.equal(render,parent.id===journalId);
    for(const change of changes){
      const page=entries.get(parent.id).pages.find(p=>p._id===change._id);
      assert.notEqual(change._id,addition._id);
      if ('name' in change)page.name=change.name;
      if ('text.content' in change)page.text.content=change['text.content'];
      writes.push(page._id);
    }
  }};
  await import('../scripts/merp-rmu/useful-links.js');
  const emit=async (hook, data)=>{
    for (const handler of callbacks.get(hook)) handler(data);
    await queueCompendiumMaintenance(()=>undefined);
  };
  await emit('ready');
  checkGuide(doc,'en');
  assert.equal(entries.get(moduleId).name,'Foundry Modules');
  assert.deepEqual(locks,[false,true]);
  assert.equal(writes.length,6);
  assert.deepEqual(doc.pages.map(p=>p._id),order);
  assert.deepEqual(doc.pages[1],addition);
  const setting = {key:'merp-ui.contentLanguage'};
  await emit('updateSetting',setting);
  assert.deepEqual(locks,[false,true]);
  language='fr';
  game.user.isGM=false;
  await emit('updateSetting',setting);
  game.user.isGM=true;
  game.users.activeGM.id='anotherGM';
  await emit('updateSetting',setting);
  assert.deepEqual(locks,[false,true]);
  checkGuide(doc,'en');
  game.users.activeGM.id=game.user.id;
  await emit('updateSetting',setting);
  assert.deepEqual(locks,[false,true,false,true]);
  assert.equal(writes.length,12);
  assert.deepEqual(doc.pages[1],addition);
  checkGuide(doc,'fr');
  assert.equal(entries.get(moduleId).name,'Les modules Foundry');
  assert.deepEqual(doc.flags,original.flags);
});
