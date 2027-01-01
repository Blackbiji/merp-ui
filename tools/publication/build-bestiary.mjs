import { ClassicLevel } from 'classic-level';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

assert(process.env.CI === 'true' && process.env.MERPUI_OFFLINE_PACK_COMPACTION === '1');
const dir = 'editorial/bestiary';
const rows = {};
for (const file of readdirSync(dir).filter(x=>x.endsWith('.json')).sort()) {
  for (const [key, record] of Object.entries(JSON.parse(readFileSync(dir+'/'+file)))) {
    assert(!Object.hasOwn(rows,key));
    rows[key] = record;
  }
}
assert.equal(Object.keys(rows).length,610);
for (const [key, journal] of Object.entries(rows)) {
  if (!key.startsWith('!journal!')) continue;
  const locales = journal.flags['merp-ui'].compendiumLocalizations;
  for (const lang of ['fr','en']) {
    assert.equal(locales[lang].pages.length,journal.pages.length);
    locales[lang].pages.forEach(({text},i)=>{
      assert(text.content);
      for (const [,id] of text.content.matchAll(/@UUID\[Compendium\.merp-ui\.merp-ui-bestiary\.JournalEntry\.(\w+)\]/g))
        assert(rows['!journal!'+id]);
      if (lang==='fr') rows['!journal.pages!'+journal._id+'.'+journal.pages[i]].text={format:1,...text};
    });
  }
}
const links = [
  ['https://www.tolkiendil.com/doku.php?id=encyclo','Tolkiendil','Retrouver un lieu, un peuple ou un personnage de la Terre du Milieu.','Look up a place, people or character in Middle-earth (in French).'],
  ['https://discord.gg/YBrepAB','Discord · ICERPGS','Échanger avec la communauté de Rolemaster Unified.','Meet the Rolemaster Unified community.'],
  ['https://github.com/wibobm/fvtt-rmu/wiki','RMU · Foundry VTT','Consulter le guide du système de jeu.','Browse the game system wiki.'],
  ['https://github.com/Blackbiji/merp-ui/releases','MERP-ui','Consulter les notes de mise à jour.','Read the release notes.'],
  ['https://github.com/Blackbiji/merp-ui/issues','GitHub','Signaler un problème en indiquant les versions de Foundry, de RMU et de MERP-ui.','Report an issue with your Foundry, RMU and MERP-ui version numbers.']
];
const localizations = {};
for (const lang of ['fr','en']) {
  const fr = lang==='fr';
  const name = fr?'Ressources et liens utiles':'Resources and useful links';
  const anchor=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const section=([url,label,f,e])=>`<p><strong>${anchor(url,label)}</strong><br>${fr?f:e}</p>`;
  const adventure=anchor('https://github.com/Blackbiji/at-the-gates-of-fennas-drunin/releases/latest',fr?'Au Seuil du Garde-Porte':'At the Gates of Fennas Drúnin');
  const content=`<h2>${name}</h2><h3>${fr?'La Terre du Milieu':'Middle-earth'}</h3>${section(links[0])}
<h3>${fr?'Nos scénarios':'Our adventures'}</h3><p><strong>${adventure}</strong><br>${fr?'Une aventure d’introduction sur les routes de l’Angle.':'An introductory adventure on the roads of the Angle.'}</p>
<p>${fr?'Liens à venir':'Links coming soon'} · <em>Adventure at Minas Anghen</em> &amp; <em>The Fate of Fennas Drúnin</em></p>
<h3>${fr?'Communauté et aide de jeu':'Community and support'}</h3>${links.slice(1).map(section).join('')}`;
  localizations[lang]={name,pages:[{name,text:{content}}]};
}
const id='MerpResources230', page='MerpLinksPage230', pack='merp-rmu-rules';
const fr=localizations.fr;
const flags={'merp-ui':{compendiumSourceKey:'resources',compendiumPack:pack,compendiumBuildLanguage:'fr',compendiumLocalizations:localizations}};
const resources={
  ['!journal!'+id]:{_id:id,name:fr.name,folder:null,sort:0,ownership:{default:2},pages:[page],flags},
  ['!journal.pages!'+id+'.'+page]:{_id:page,name:fr.name,type:'text',title:{show:false,level:1},text:{format:1,...fr.pages[0].text},sort:100000,flags:{},ownership:{default:-1},system:{}}
};
assert(existsSync('packs/'+pack+'/CURRENT'));
const useful=structuredClone(resources);
useful['!journal!'+id].flags['merp-ui'].compendiumPack='merp-ui-links';
// These bilingual guides belong to Rules & References only. The separate
// Useful Links pack keeps its original single entry. IDs do not depend on
// translated headings and the existing module guide retains its UUIDs.
for (const [source, journalId, pageCount, pageId] of [
  ['modules', 'MerpModules0231x', 1, () => 'MerpModGuide0231'],
  ['skill-checks', 'MerpSkillChecks2', 5, n => 'MerpSkillsPg' + String(n).padStart(4, '0')]
]) {
  const guide=JSON.parse(readFileSync('editorial/'+source+'.json','utf8'));
  assert.match(journalId,/^[a-zA-Z0-9]{16}$/);
  assert(!Object.hasOwn(resources,'!journal!'+journalId),source+' duplicate journal ID');
  for (const language of ['fr','en']) {
    const locale=guide[language];
    assert(locale?.name?.trim() && Array.isArray(locale.pages) && locale.pages.length, source+' / '+language);
    assert.equal(locale.pages.length,pageCount,source+' page count mismatch in '+language);
    for (const item of locale.pages)
      assert(item.name?.trim() && item.text?.content?.trim(),source+' empty page in '+language);
  }
  const entry=structuredClone(resources['!journal!'+id]);
  Object.assign(entry,{_id:journalId,name:guide.fr.name,pages:[]});
  Object.assign(entry.flags['merp-ui'],{compendiumSourceKey:source,compendiumLocalizations:guide});
  resources['!journal!'+journalId]=entry;
  for (const [index, item] of guide.fr.pages.entries()) {
    const chapter=structuredClone(resources['!journal.pages!'+id+'.'+page]);
    const child=pageId(index+1);
    assert.match(child,/^[a-zA-Z0-9]{16}$/);
    assert(!entry.pages.includes(child),source+' duplicate page ID');
    Object.assign(chapter,{_id:child,name:item.name,text:{format:1,...item.text},sort:100000*(index+1)});
    entry.pages.push(child);
    resources['!journal.pages!'+journalId+'.'+child]=chapter;
  }
  // Keep the text attached to its own page if a GM inserts or sorts pages.
  if (pageCount > 1) entry.flags['merp-ui'].compendiumLocalizationPageIds = [...entry.pages];
}
const actors=JSON.parse(readFileSync('editorial/creatures.json'));
const register=JSON.parse(readFileSync('editorial/conversion-register.json'));
assert.equal(register.profiles.length,296);
for(const {technical:p} of register.profiles){
 assert.equal(actors['!actors!'+p.actor].flags['merp-ui'].creatureProfile,p.key);
 assert(rows['!journal!'+p.journal]);
}
const bard=JSON.parse(readFileSync('data/merp-rmu/non-rmu-spell-lists.json')).spellLists.find(x=>x.key==='bard-lores');
const lore=structuredClone(bard.document);
lore._id='MerpBardLores231';
Object.assign(lore.flags['merp-ui'],{compendiumSourceKey:bard.key,compendiumPack:'merp-rmu-spell-lists',compendiumLocalizations:bard.localizations,compendiumBuildLanguage:'en'});
for (const [name,data] of [['merp-rmu-spell-lists',{['!items!'+lore._id]:lore}],[pack,resources],['merp-ui-links',useful],['merp-ui-creatures',actors],['merp-ui-bestiary',rows]]) {
  const db=new ClassicLevel('packs/'+name,{valueEncoding:'json'});
  await db.open();
  try {
    await db.batch(Object.entries(data).map(([key,value])=>({type:'put',key,value})),{sync:true});
    for(const [key,value] of Object.entries(data)) assert.deepEqual(await db.get(key),value);
  } finally { await db.close(); }
}
