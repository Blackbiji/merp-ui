import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {offerMerpDice,registerMerpDice,registerMerpDiceHooks} from '../scripts/merp-rmu/dice-so-nice.js';
const root=new URL('../',import.meta.url);
const FACES={d4:4,d6:6,d8:8,d10:10,d12:12,d20:20,d100:10};
const register=lang=>{
 const dict=JSON.parse(readFileSync(new URL(`lang/${lang}.json`,root),'utf8'));
 const systems=[],presets=[];
 globalThis.game={i18n:{localize:key=>{assert.equal(typeof dict[key],'string',`${lang}: ${key}`);return dict[key];}}};
 registerMerpDice({addSystem:s=>systems.push(s),addDicePreset:p=>presets.push(p)});
 return {systems,presets};
};
test('both presets are grouped under MERP-UI, with localized names',()=>{
 for(const lang of ['en','fr']){
  const {systems}=register(lang);
  assert.deepEqual(systems.map(s=>[s.id,s.group]),[['merp-ui-eye-light','MERP-UI'],['merp-ui-eye-dark','MERP-UI']]);
  assert.equal(new Set(systems.map(s=>s.name)).size,2);
 }
});
test('each preset covers every die, with the eye on the highest face only',()=>{
 const {systems,presets}=register('en');
 assert.deepEqual(presets.map(p=>`${p.system} ${p.type}`),systems.flatMap(s=>Object.keys(FACES).map(t=>`${s.id} ${t}`)));
 for(const {type,labels,bumpMaps,emissiveMaps} of presets)for(const faces of [labels,bumpMaps,emissiveMaps]){
  assert.equal(faces.length,FACES[type]);
  assert.deepEqual(faces.filter(f=>f.endsWith('.webp')),[faces.at(-1)]);
 }
});
test('every image ships at 256x256, and none is unused',()=>{
 const used=new Set(register('en').presets.flatMap(p=>[p.labels,p.bumpMaps,p.emissiveMaps].map(f=>f.at(-1).replace('modules/merp-ui/assets/dice/',''))));
 assert.deepEqual([...used].sort(),readdirSync(new URL('assets/dice/',root)).sort());
 for(const name of used){
  const b=readFileSync(new URL('assets/dice/'+name,root));
  assert.equal(b.toString('latin1',8,16),'WEBPVP8L',name);
  const bits=b.readUInt32LE(21);
  assert.deepEqual([(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1],[256,256],name);
 }
});

const offer=async({appearance,color='#000000',offered=false,packageSystem}={})=>{
 const stored={system:undefined,offered};
 globalThis.game={
  settings:{get:()=>stored.offered,set:async(_scope,_key,value)=>{stored.offered=value;}},
  user:{color,getFlag:()=>appearance,setFlag:async(_scope,_key,value)=>{stored.system=value.global.system;}}
 };
 await offerMerpDice({
  getRole:()=>({defaults:{global:{system:packageSystem}}}),
  exports:{
   COLORSETS:{custom:{background:'#000000'},ivory:{background:'#ece4d0'},mixed:{background:['#ffffff','#000000']}},
   Utils:{contrastOf:hex=>parseInt(hex.slice(1,3),16)>=128?'#000000':'#FFFFFF'}
  }
 });
 return stored;
};
test('Standard dice become the eye that shows on their color',async()=>{
 assert.deepEqual(await offer(),{system:'merp-ui-eye-light',offered:true});
 assert.equal((await offer({color:'#eeeeee'})).system,'merp-ui-eye-dark');
 const picked=async global=>(await offer({appearance:{global:{system:'standard',...global}}})).system;
 assert.equal(await picked({colorset:'custom',diceColor:'#eeeeee'}),'merp-ui-eye-dark');
 assert.equal(await picked({colorset:'custom',diceColor:'#111111'}),'merp-ui-eye-light');
 assert.equal(await picked({colorset:'ivory',diceColor:'#111111'}),'merp-ui-eye-dark');
 assert.equal(await picked({colorset:'mixed',diceColor:'#111111'}),'merp-ui-eye-dark');
});
test('the Iron Crown gives way to the eye, once',async()=>{
 for(const system of ['iron-crown-white','iron-crown-black']){
  const appearance={global:{system}};
  assert.deepEqual(await offer({appearance}),{system:'merp-ui-eye-light',offered:true});
  assert.equal((await offer({appearance,color:'#eeeeee'})).system,'merp-ui-eye-dark');
  assert.equal((await offer({appearance,offered:true})).system,undefined);
 }
});
test('chosen dice are left alone, and the offer is made once',async()=>{
 assert.deepEqual(await offer({appearance:{global:{system:'dot'}}}),{system:undefined,offered:true});
 assert.equal((await offer({packageSystem:'other'})).system,undefined);
 assert.equal((await offer({offered:true})).system,undefined);
});
test('hooks register a hidden per-user setting and wait for Dice So Nice',()=>{
 const settings=[],hooks=[];
 globalThis.game={settings:{register:(...args)=>settings.push(args)}};
 globalThis.Hooks={once:name=>hooks.push(name)};
 registerMerpDiceHooks();
 assert.deepEqual(hooks,['diceSoNiceReady']);
 assert.equal(settings[0][2].scope,'user');
 assert.equal(settings[0][2].config,false);
});
