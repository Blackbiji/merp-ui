import {readFileSync as file} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {resolveSpecies,speciesTier,speciesTiers} from '../../scripts/merp-rmu/species-core.js';
import {resolveBestiary} from '../../scripts/merp-rmu/bestiary-core.js';
import {loreIndex,fieldLabels} from '../../scripts/merp-rmu/bestiary-index.js';
const catalogs=Object.fromEntries(['wolf','warg'].map(k=>[k,JSON.parse(file('editorial/lore/'+k+'.json'))]));
const bestiary=JSON.parse(file('editorial/lore/bestiary.json','utf8'));
const {version} = JSON.parse(file('module.json','utf8'));
const html = file(`dist/MERP-UI-${version}-Bestiaire-Lore.html`, 'utf8');
assert.ok(html.includes(`<title>MERP-ui ${version} · Bestiaire</title>`));
const js = html.match(/<script>([\s\S]+?)<\/script>/)[1];
const E=()=>({
 children:[],dataset:{},hidden:false,style:{},focus(){},setAttribute(k,v){this[k]=v},addEventListener(key,fn){this['on'+key]=fn;},
 append(el){this.children.push(el)},replaceChildren(...args){this.children=args;},click(){return this.onclick?.()},
 get valueAsNumber(){return Number(this.value)}
});
const dom=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],E()]));
const langs=['fr','en'].map(lang=>({...E(),dataset:{lang}}));
const translated=[...html.matchAll(/\bdata-t="([^"]+)"/g)].map(m=>({...E(),dataset:{t:m[1]}}));
const translatedValue=key=>translated.find(e=>e.dataset.t===key).textContent;
const copies=[];
const fake={document:{title:'MERP-ui',getElementById:k=>dom[k],documentElement:{},createElement:E,querySelectorAll:s=>s==='[data-lang]'?langs:s==='[data-t]'?translated:[],addEventListener(){}},window:{scrollTo(){}},navigator:{clipboard:{writeText:async text=>{copies.push(text)}}},Option:class{constructor(text,value){this.text=text;this.value=value}},console};
runInNewContext(js.replace("localise('fr');","globalThis.__data=state;globalThis.refresh=render;localise('fr');"),fake);
function notDelivered(){
 assert.ok(dom.player.hidden&&!dom.gm.hidden);
 assert.equal(dom.sentText.textContent,'');
 assert.equal(dom.playerText.textContent,'');
 assert.ok(dom.read.hidden&&dom.read.disabled&&dom.copy.hidden&&dom.copy.disabled);
 const count=copies.length;
 dom.read.click();dom.copy.click();
 assert.equal(copies.length,count);
 assert.ok(dom.player.hidden&&!dom.gm.hidden);
}
function draftCheck(){
 notDelivered();
 assert.ok(!dom.draft.hidden&&dom.afterReview.hidden);
}
function select(k,val){dom[k].value=val;dom[k].onchange()}
function input(k,val){dom[k].value=val;dom[k].oninput()}
function checkRollControls(noRoll) {
 assert.equal(dom.rollBlock.hidden,noRoll);
 assert.equal(dom.outcome.disabled,noRoll);
 assert.equal(dom.modifierHelp.hidden,noRoll);
 assert.equal(dom.rollHelp.textContent.length===0,noRoll);
 if(noRoll)assert.equal(dom.modifierHelp.open,false);
}
function checkModeHelp(fr){
 assert.ok(translated.every(e=>e.textContent?.trim()),'Every static label is translated');
 assert.equal(translatedValue('modes'),fr?'Résolution':'Resolution');
 assert.match(translatedValue('modifierTitle'),fr?/^Modificateur\(s\)/:/^Modifier\(s\)/);
 assert.match(translatedValue('complementary'),/100 ?%.*50 ?%.*25 ?%/);
 assert.match(translatedValue('modifierExample'),/−40.*\+8.*\+3.*\+1.*\+12.*−28/);
 assert.match(translatedValue('modifierExample'),fr?/Autre Modificateur/:/Other Modifier/);
 assert.deepEqual(dom.mode.children.map(b=>b.children[0].textContent),fr?
  ['Mixte · degré de savoir et observation','Degrés de connaissance seulement · sans jet','Observation seule (avec jet)']:
  ['Mixed · knowledge tier and observation','Knowledge tiers only · no roll','Observation only (with a roll)']);
 const [mixed,tiers,roll]=dom.mode.children;
 for(const preset of [0,8]){
  dom.presets.children[preset].click();
  checkRollControls(false);
  assert.match(dom.modeHelp.textContent,fr?/reconnaît la créature à vue/:/recognises the creature on sight/);
  select('visibility','obscured');
  assert.match(dom.modeHelp.textContent,fr?/au moins un succès.*Le Meneur décide/:/at least a Success.*The GM decides/);
  const previous=dom.outcome.value;
  dom.modifierHelp.open=true;
  tiers.click();
  checkRollControls(true);
  assert.match(dom.modeHelp.textContent,fr?/conserve ses connaissances.*impossible d’identifier.*Aucun modificateur/:/retains their knowledge.*cannot identify.*No modifier/);
  assert.equal(dom.insight.textContent,fr?'5 savoirs  ·  0 observation':'5 known facts  ·  0 observations');
  const draft=dom.gmText.value;
  select('outcome','success');
  assert.equal(dom.gmText.value,draft);
  roll.click();
  checkRollControls(false);
  assert.equal(dom.outcome.value,previous);
  assert.match(dom.modeHelp.textContent,fr?/Seul le résultat du jet/:/The roll alone/);
  assert.match(dom.insight.textContent,/^0 /);
  mixed.click();checkRollControls(false);
 }
}
function preview(text){
 assert.ok(!dom.read.disabled&&!dom.read.hidden&&!dom.copy.disabled&&!dom.copy.hidden);
 assert.equal(dom.sentText.textContent,text);
 dom.read.click();assert.ok(dom.gm.hidden&&!dom.player.hidden);
 assert.equal(dom.playerText.textContent,text);
 dom.return.click();assert.ok(dom.player.hidden&&!dom.gm.hidden);
}
let n=0, tests=0;
for(const lang of langs){
 lang.click();
 checkModeHelp(lang.dataset.lang==='fr');
 assert.equal(dom.presets.children.length,9);
 assert.equal(dom.subject.children.length,283);
 for(const button of dom.presets.children){button.click();draftCheck();assert.ok(dom.gmText.value.length>0)}
 const phrase=lang.dataset.lang==='fr'?'Deux loups et un Ouargue.':'Two wolves and one Warg.';
 const group=dom.presets.children[5];
 group.click();
 assert.equal(dom.packSize.value,3);
 assert.ok(dom.gmText.value.includes(phrase));
 select('visibility','obscured');
 assert.ok(!dom.gmText.value.includes(phrase));
 select('outcome','absoluteSuccess');
 assert.ok(!dom.gmText.value.includes(phrase));
 select('subject','wolf');assert.equal(dom.packSize.value,'');assert.ok(dom.packBlock.hidden);
 group.click();select('specialty','general');assert.ok(!dom.gmText.value.includes(phrase));
 group.click();
 for(const size of ['1','12.5','100','0']){
  input('packSize',size);assert.ok(dom.send.disabled);dom.send.click();draftCheck()
 }
 for(const size of ['2','3','99','']){
  input('packSize',size);assert.ok(!dom.send.disabled);draftCheck();
  assert.equal(dom.gmText.value,resolveSpecies({...fake.__data,packSize:Number(size),catalogs}).safeText)
 }
 input('gmText','  \n');dom.send.click();draftCheck();assert.ok(dom.send.disabled);
 const written='Traces…\n\n  <b>Paroles</b> & <script>secret</script>\nUn indice.';
 input('gmText',written);assert.ok(!dom.send.disabled);draftCheck();dom.send.click();
 preview(written);
 await dom.copy.click();assert.equal(copies.at(-1),written);
 const original=dom.sentText.textContent;
 dom.gmText.value='overwritten';dom.send.click();dom.decline.click();assert.equal(dom.sentText.textContent,original);
 dom.retry.click();draftCheck();
 input('gmText','private');dom.decline.click();notDelivered();assert.ok(dom.draft.hidden);
 dom.retry.click();draftCheck();assert.ok(dom.gmText.value!=='private');
 dom.presets.children[3].click();
 assert.ok(!dom.guard.hidden&&!dom.error.checked);
 input('gmText','edited safe');dom.error.checked=true;dom.error.onchange();
 assert.notEqual(dom.gmText.value,'edited safe');input('gmText','edited alternate');
 dom.error.checked=false;dom.error.onchange();assert.equal(dom.gmText.value,'edited safe');
 dom.error.checked=true;dom.error.onchange();assert.equal(dom.gmText.value,'edited alternate');
 dom.send.click();preview('edited alternate');dom.plus.click();draftCheck();assert.ok(!dom.error.checked);
 for(const key of ['wolf','warg'])for(const spec of ['wolves','wargs','general','other'])for(const visibility of ['clear','obscured'])for(const mode of ['mixed','tiers','roll'])for(const outcome of ['absoluteFailure','failure','partialSuccess','success','absoluteSuccess'])for(const r of [0,1,6,11,16,20,21,30]){
  const ranks=r;
  assert.equal(speciesTier(ranks),[1,6,11,16,21].filter(t=>t<=ranks).length);
  n++;
  for(const packSize of key==='wolf'?[0]:[0,3]){
   const state={subject:key,specialty:spec,visibility,mode,outcome,ranks,lang:lang.dataset.lang,packSize};
   Object.assign(fake.__data,state);fake.refresh();
   const c=resolveSpecies({...state,catalogs});
   draftCheck();assert.equal(dom.gmText.value,c.safeText);
   assert.equal(dom.guard.hidden,!c.needsReview);
   checkRollControls(mode==='tiers');
   assert.equal(dom.gmText.value.includes(phrase),Boolean(c.identified&&packSize===3&&visibility==='clear'));
   if(c.needsReview){
    dom.error.checked=true;dom.error.onchange();draftCheck();
    assert.equal(dom.gmText.value,c.text);
   }
   dom.send.click();preview(c.needsReview?c.text:c.safeText);
   dom.retry.click();draftCheck();dom.decline.click();notDelivered();
   tests++;
  }
 }
}
console.log('PASS',n,'FR/EN resolutions and',tests,'approval and rejection cycles, including optional pack counts. Tier boundaries, user edits, disabled copy, safe vs false, hidden player view.');
let resolutions=0,permissions=0;
function namePermission(enabled){
 dom.allowName.checked=enabled;dom.allowName.onchange();
}
function compareEntry(){
 const args={...fake.__data,catalogs:bestiary};
 const res=resolveBestiary(args);
 checkRollControls(args.mode==='tiers');
 draftCheck();
 assert.equal(dom.gmText.value,res.safeText);
 assert.ok(dom.gmText.value.trim()&&!dom.gmText.value.includes('undefined'));
 assert.equal(dom.guard.hidden,!(res.needsReview&&res.text!==res.safeText));
 if(!dom.guard.hidden){
  dom.error.checked=true;dom.error.onchange();
  assert.equal(dom.gmText.value,res.text);draftCheck();
 }
 resolutions++;
 return res;
}
for (const lang of langs){
 lang.click();
 const lng=Number(lang.dataset.lang==='en');
 input('search','Draugwath');assert.equal(dom.subject.value,'wolf');
 input('search','elephan');
 assert.ok(dom.subject.children.some(o=>o.value==='andamunda'));
 input('search','  Khamul ');
 assert.equal(dom.subject.children.length,1);
 assert.equal(dom.subject.value,'nine-khamul');
 assert.equal(dom.allowName.checked,false);
 dom.send.click();preview(dom.sentText.textContent);
 input('search','zzzzzzzzz');notDelivered();assert.ok(dom.draft.hidden&&dom.send.disabled);
 input('search','smaug');draftCheck();assert.equal(dom.subject.value,'smaug');
 input('search','');draftCheck();assert.equal(dom.subject.children.length,283);
 for (const [key,info] of Object.entries(loreIndex)){
  select('subject',key);
  assert.equal(dom.subjectName.textContent,info.name[lng]);
  assert.ok(!dom.allowName.checked);
  assert.equal(dom.nameBlock.hidden,!info.named);
  assert.equal(dom.specialty.value,'auto');
  assert.ok(dom.specialty.children[0].text.includes(fieldLabels[info.primary][lng]));
  assert.equal(fake.__data.specialty,info.primary);
  assert.deepEqual(dom.specialty.children.map(o=>o.value),['auto',info.primary,...info.related,'other']);
  assert.ok(dom.packBlock.hidden);
  for(const skill of [info.primary,...info.related,'other']){
   select('specialty',skill);
   assert.equal(fake.__data.specialty,skill);
   for(const [ranks,mode,outcome,visibility] of [[21,'mixed','absoluteSuccess','clear'],[2,'mixed','absoluteFailure','obscured'],[6,'roll','success','obscured'],[15,'tiers','partialSuccess','clear'],[21,'tiers','absoluteSuccess','obscured']]){
    Object.assign(fake.__data,{mode,outcome,visibility,ranks});fake.refresh();
    const result=compareEntry();
    if(mode==='tiers'&&visibility==='obscured'){
     assert.ok(!result.identified&&result.observedKeys.length===0);
     assert.match(dom.modeHelp.textContent,lng?/cannot identify the creature/:/impossible d’identifier la créature/);
    }
    dom.send.click();preview(dom.sentText.textContent);
   }
  }
  select('specialty','auto');assert.equal(fake.__data.specialty,info.primary);
  Object.assign(fake.__data,{mode:'mixed',outcome:'absoluteSuccess',visibility:'clear',ranks:21});fake.refresh();
  const before=compareEntry();
  if(info.named){
   const identity=bestiary.scenes[key].id[lng];
   assert.ok(!before.safeText.includes(identity),key);
   namePermission(true);const named=compareEntry();
   assert.ok(named.safeText.includes(identity),key);
   permissions++;
   dom.send.click();preview(named.safeText);dom.retry.click();draftCheck();
   assert.equal(dom.allowName.checked,false);
   assert.equal(dom.gmText.value,before.safeText);
   namePermission(true);
   select('visibility','obscured');
   const obscured=compareEntry();
   assert.ok(!obscured.named&&!obscured.safeText.includes(identity),key);
   select('visibility','clear');
   for(const skill of [...info.related,'other']){
    select('specialty',skill);
    const indirect=compareEntry();
    assert.ok(!indirect.named&&!indirect.safeText.includes(identity),key);
   }
  }
  dom.decline.click();notDelivered();
 }
}
console.log('PASS',resolutions,'FR/EN bestiary resolutions and',permissions,'individual authorisations verified against module sources.');
