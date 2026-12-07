import { loadModuleJson } from "./json-loader.js";
/** MERP-ui 2.0.21 test patch: native RMU skill picker choices and bilingual labels.
 * Lists are dialog-local; never write source Items, Actor Items or compendiums.
 * Native specialization values are not translated when stored by RMU.
 */
const row = (en, fr, ...aliases) => ({en, fr, aliases});
// MERP editorial allowlists: Core Law 1.4.103 + setting-appropriate additions.
// Do not pass through arbitrary campaign options (e.g. modern technology).
// Keep canonical RMU keys, translate only the visible labels.
const definitions = {
  Piloting: {fr:"Pilotage", rows:[
    row("Canoe","Canoë"), row("Caravel","Caravelle"), row("Cart","Charrette","Charette"),
    row("Chariot","Char de guerre","Char"), row("Galleon","Galion"), row("Junk","Jonque"),
    row("Longship","Navire long","Drakkar"), row("Sleigh","Traîneau"), row("Wagon","Chariot"),
    row("Rowboat","Barque à rames","Barque","Chaloupe à rames"), row("Raft","Radeau"),
    row("Sailing Ship","Voilier"), row("Boat","Bateau"), row("Ship","Navire")
  ]},
  Survival: {fr:"Survie", rows:[
    row("Alpine","Milieu alpin"), row("Oceans","Océans","Ocean"),
    row("Underground","Milieu souterrain"), row("Ice Caps & Polar Deserts","Calottes glaciaires et déserts polaires"),
    row("Tundra","Toundra"), row("Boreal Forests","Forêts boréales"),
    row("Desert & Xeric Shrublands","Déserts et landes arides"), row("Prairies & Steppes","Prairies et steppes"),
    row("Temperate Forests","Forêts tempérées"), row("Hot Deserts","Déserts chauds"),
    row("Savannas & Grasslands","Savanes et prairies tropicales"), row("Tropical Forests","Forêts tropicales"),
    row("Urban","Milieu urbain","Urbaine","Urbain"), row("Own Region","Propre région","Région d’origine","Own")
  ]},
  Administration: {fr:"Administration", rows:[
    row("Bookkeeper","Comptable"), row("Chamberlain","Chambellan"), row("Government","Administration publique"),
    row("Judge","Juge"), row("Librarian","Bibliothécaire","Libraire"), row("Manager","Gestionnaire"),
    row("Officer","Officier"), row("Quartermaster","Quartier-maître"), row("Seneschal","Sénéchal"),
    row("Steward","Intendant"), row("Clerk","Commis"), row("Magistrate","Magistrat"),
    row("Tax Collector","Percepteur"), row("Treasurer","Trésorier"), row("Secretary","Secrétaire"),
    row("Mayor","Maire"), row("Administrator","Administrateur")
  ]},
  Trade: {fr:"Commerce et Métiers", aliases:["Métier","Commerces et Métiers","Métier de commerce","Métiers de commerce","Commerces et métiers","Trade (Vocation)"], rows:[
    row("Academic","Érudit"), row("Adventurer","Aventurier"), row("Animal Trainer","Dresseur d’animaux"),
    row("Artisan","Artisan"), row("Assassin","Assassin"), row("Athlete","Athlète"), row("Bandit","Bandit"),
    row("Blacksmith","Forgeron"), row("Brigand","Brigand"), row("Carpenter","Charpentier"),
    row("Craftsman","Ouvrier qualifié"), row("Enforcer","Homme de main"), row("Explorer","Explorateur"),
    row("Farmer","Cultivateur","Fermier"), row("Fence","Receleur"), row("Gambler","Joueur"),
    row("Gladiator","Gladiateur"), row("Herdsman","Éleveur"), row("Highwayman","Bandit de grand chemin"),
    row("Hunter","Chasseur"), row("Martial Artist","Combattant à mains nues"), row("Merchant","Marchand"),
    row("Miner","Mineur"), row("Pirate","Pirate"), row("Pit Fighter","Combattant d’arène"),
    row("Poisoner","Empoisonneur"), row("Raider","Pillard"), row("Sailor","Marin"),
    row("Scholar","Savant"), row("Scout","Éclaireur"), row("Scribe","Scribe"), row("Soldier","Soldat"),
    row("Thief","Voleur"), row("Tinker","Rétameur"), row("Trapper","Trappeur"), row("Tribal Warrior","Guerrier tribal"),
    row("Weaver","Tisserand"), row("Wilderness Guide","Guide des terres sauvages"),
    row("Armorer","Armurier","Armourer"), row("Baker","Boulanger"), row("Barber","Barbier"),
    row("Brewer","Brasseur"), row("Butcher","Boucher"), row("Fisherman","Pêcheur","Fisher"),
    row("Gardener","Jardinier"), row("Jeweler","Joaillier","Jeweller"), row("Leather worker","Maroquinier","Leatherworker"),
    row("Mason","Maçon"), row("Miller","Meunier"), row("Potter","Potier"), row("Saddler","Sellier"),
    row("Shepherd","Berger"), row("Shipwright","Charpentier de marine"), row("Cobbler","Cordonnier","Shoemaker"),
    row("Tailor","Tailleur"), row("Tanner","Tanneur"), row("Woodcutter","Bûcheron"), row("Teamster","Charretier"),
    row("Laborer","Journalier","Labourer"), row("Porter","Porteur"), row("Smuggler","Contrebandier"),
    row("Cooper","Tonnelier"), row("Cartwright","Charron"), row("Goldsmith","Orfèvre"), row("Fletcher","Fabricant de flèches")
  ]},
  Service: {fr:"Services", aliases:["Métier de service","Métiers de service","Service"], rows:[
    row("Acrobat","Acrobate"), row("Advocate/Barrister","Avocat"), row("Ambassador","Ambassadeur"), row("Apothecary","Apothicaire"),
    row("Beggar","Mendiant"), row("Bodyguard","Garde du corps"), row("Bonesetter","Rebouteux"), row("Charlatan","Charlatan"),
    row("Chef","Cuisinier"), row("Con Artist","Escroc"), row("Cultist","Adepte d’un culte"), row("Detective","Enquêteur"),
    row("Diplomat","Diplomate"), row("Duelist","Duelliste"), row("Fighting Trainer","Maître d’armes"), row("Guardsman","Garde"),
    row("Guide","Guide"), row("Healer","Guérisseur"), row("Innkeeper","Aubergiste"), row("Juggler","Jongleur"),
    row("Knight","Chevalier"), row("Mercenary","Mercenaire"), row("Military","Militaire"), row("Musician","Musicien"),
    row("Noble","Noble"), row("Physicker","Médecin"), row("Priest","Prêtre"), row("Researcher","Chercheur"),
    row("Sailor","Marin"), row("Shaman","Chaman"), row("Soldier","Soldat"), row("Sommelier","Sommelier"), row("Spy","Espion"),
    row("Squire","Écuyer"), row("Teacher","Enseignant"), row("Temple Guard","Garde du temple"), row("Town Guard","Garde de la ville"),
    row("Valet","Valet"), row("Herbalist","Herboriste"), row("Messenger","Messager"), row("Stablehand","Palefrenier"), row("Ferryman","Passeur")
  ]},
  "Animal Handling": {fr:"Dressage", aliases:["Soins aux animaux","Manutention des Animaux","Manipulation des animaux","Dresser les animaux"], rows:[
    row("Horse","Cheval"),row("Camel","Chameau"),row("Cattle","Bovins"),row("Dog","Chien"),row("Elephant","Éléphant (Mûmak)","Mûmak","Mumak","Mûmakil"),row("Pig","Porc"),row("Poultry","Volailles"),row("Sheep","Mouton"),row("Goat","Chèvre"),row("Pony","Poney"),row("Donkey","Âne"),row("Mule","Mulet"),row("Falcon","Faucon")
  ]},
  Riding: {fr:"Équitation", rows:[row("Horse","Cheval"),row("Boar","Sanglier"),row("Camel","Chameau"),row("Elephant","Éléphant (Mûmak)","Mûmak","Mumak","Mûmakil"),row("Giant Eagle","Grand Aigle"),row("Wolf","Loup"),row("Warg","Ouargue"),row("Pony","Poney"),row("Mule","Mulet"),row("Donkey","Âne")]},
  Culinary: {fr:"Art Culinaire", aliases:["Cuisine"], rows:[row("Cook","Cuisinier"),row("Brewer","Brasseur"),row("Sommelier","Sommelier"),row("Butcher","Boucher"),row("Cheese maker","Fromager"),row("Baker","Boulanger"),row("Winemaker","Vigneron")]},
  "Fabric Craft": {fr:"Artisanat Textile", aliases:["Travail des textiles"], rows:[row("Spinster","Fileuse / Fileur"),row("Dyer","Teinturier"),row("Tailor","Tailleur"),row("Weaver","Tisserand"),row("Seamstress","Couturière / Couturier"),row("Tapestry knotter","Tapissier"),row("Hatter","Chapelier"),row("Rope braider","Cordier")]},
  Leathercraft: {fr:"Travail du Cuir", aliases:["Artisanat du cuir"], rows:[row("Tanner","Tanneur"),row("Leather worker","Maroquinier"),row("Saddler","Sellier"),row("Cobbler","Cordonnier"),row("Tent maker","Fabricant de tentes"),row("Armorer","Armurier","Armourer"),row("Girdler","Ceinturier")]},
  Metalcraft: {fr:"Travail du Métal", aliases:["Artisanat du métal"], rows:[row("Blacksmith","Forgeron"),row("Coppersmith","Chaudronnier"),row("Foundry worker","Fondeur"),row("Jeweler","Joaillier","Jeweller"),row("Goldsmith","Orfèvre"),row("Silversmith","Orfèvre en argent"),row("Weaponsmith","Forgeron d’armes"),row("Armorer","Armurier","Armourer")]},
  Stonecraft: {fr:"Travail de la Pierre", aliases:["Artisanat de la pierre"], rows:[row("Mason","Maçon"),row("Stone dresser","Tailleur de pierre"),row("Sculptor","Sculpteur"),row("Gem grinder","Lapidaire"),row("Potter","Potier"),row("Glazer","Émailleur")]},
  Woodcraft: {fr:"Travail du Bois", aliases:["Artisanat du bois"], rows:[row("Sawyer","Scieur"),row("Carpenter","Charpentier"),row("Shipwright","Charpentier de marine"),row("Cartwright","Charron"),row("Cooper","Tonnelier"),row("Bowyer","Facteur d’arcs"),row("Fletcher","Fabricant de flèches"),row("Woodcarver","Sculpteur sur bois")]},
  Music: {fr:"Musique", rows:[row("Singing","Chant"),row("Drums","Tambours"),row("Flutes","Flûtes"),row("Woodwinds","Bois"),row("Horns","Cors"),row("Triangle","Triangle"),row("Harp","Harpe"),row("Lute","Luth"),row("Fiddle","Vielle"),row("Pipes","Pipeaux")]},
  Engineering: {fr:"Ingénierie", rows:[row("General","Général"),row("Fortifications","Fortifications"),row("Bridges","Ponts"),row("Siege Engines","Engins de siège"),row("Hydraulic Works","Ouvrages hydrauliques"),row("Mining Works","Travaux miniers")]},
  Mechanics: {fr:"Mécanique", rows:[row("Operation","Utilisation de mécanismes"),row("Repair and Construction","Réparation et fabrication de mécanismes")]}
};
const additional = {}; // No uncontrolled passthrough of native or campaign lists.
// English Chariot and Wagon must remain distinct; prefer exact English keys
// before French aliases (a French Chariot label can be the native Wagon).
export function normalizePickerLabel(value) {
  return typeof value === "string" ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g,"'").replace(/^RMU\.(?:Skills|SkillCategory|Specializations)\./i, "").replace(/\s+/g," ").trim().toLowerCase() : "";
}
export function readablePickerLabel(value, lang="fr") {
  if(typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  for(const key of [lang,"Name","Label","label","name","title","value"]) {
    const v=value[key]; if(typeof v==="string" && v.trim())return v.trim();
  }
  return "";
}
const norm=normalizePickerLabel;
export function pickerSkillKey(skill) {
  const candidates=typeof skill === "string" ? [skill] : [skill?.system?.name,skill?.canonicalName,skill?.name,skill?.label,skill?.skillName,skill?.id,skill?._id,skill?.uuid,skill?.sourceSkillUuid,skill?.skillId];
  const ids={"KhoXMwjrDLoGNIx3":"Administration","ueEMRlAev2OGEnVr":"Piloting","29O9BrL1YnUx2vxg":"Survival","oXiINQkYe7WgWr5r":"Trade","guhZS3KPcDkXrGyE":"Service","wMoWTVheb7qWzDRe":"Animal Handling","jR3z1CEI1xunew8f":"Riding","RMTmeNI1xTpNIGxE":"Culinary","6OV02K1mzNPyWGk3":"Fabric Craft","bn8gpyecFdgUsI1v":"Leathercraft","nPKYuxvkfv8Nfjf3":"Metalcraft","6toVvXZqMqkRMPDw":"Stonecraft","SYfMsQbObrOgLGsN":"Woodcraft","OcviBIwfqLH8BTco":"Music","wTiAXVO2XdSVG6Ni":"Engineering","qdGm8l0rATW6zmNM":"Mechanics"};
  for(const raw of candidates){
    const values=typeof raw === "object" && raw ? [readablePickerLabel(raw,"en"),readablePickerLabel(raw,"fr")] : [raw];
    for(const value of values){
      if(typeof value!=="string")continue;
      const byId=ids[value.split('.').at(-1)]; if(byId)return byId;
      if(/^rmu\.skills?\./i.test(value)) {
        const byKey=Object.keys(definitions).find(k=>norm(k)===norm(value.replace(/^rmu\.skills?\./i, "").replace(/\.Name$/i,"")));
        if(byKey)return byKey;
      }
      for(const [key,def] of Object.entries(definitions)) if([key,def.fr,...(def.aliases??[])].some(x=>norm(x)===norm(value)))return key;
    }
  }
  return null;
}
export const skillPickerName=(key,lang)=>definitions[key]?(lang==="fr"?definitions[key].fr:key):null;
function matchRow(key,value){
  const rows=[...(definitions[key]?.rows??[]),...(additional[key]??[])];
  const n=norm(value); if(!n)return null;
  return rows.find(x=>norm(x.en)===n)??rows.find(x=>[x.fr,...x.aliases].some(v=>norm(v)===n))??null;
}
export function specializationLabel(key,value,lang){
  const r=matchRow(key,value); return r?.[lang]??null;
}
function specIdentity(key,value){return norm(matchRow(key,value)?.en??value);}
const intruder = value => ["trickery","sleight of hand","sleight-of-hand","tour de passe-passe","tour de passe passe","tours de passe-passe","prestidigitation"].includes(norm(value));
export function pickerOptions(key,native=[],{edited=null,used=[]}={}){
  if(!definitions[key])return native;
  const source=Array.isArray(native)?native.filter(x=>typeof x==='string'&&x.trim()):[];
  // Keep RMU's real string values wherever the native option already exists.
  const out=[];const seen=new Set(); const excluded=new Set(used.map(v=>specIdentity(key,v)));
  const insert=(v,{force=false}={})=>{const id=specIdentity(key,v);if(!id||seen.has(id)||(!force&&excluded.has(id))||(!force&&key==="Piloting"&&intruder(v)))return;seen.add(id);out.push(v);};
  for(const r of definitions[key].rows){
    const actual=(typeof edited==="string"&&specIdentity(key,edited)===norm(r.en)?edited:null)??source.find(v=>norm(v)===norm(r.en))??source.find(v=>specIdentity(key,v)===norm(r.en))??r.en;
    insert(actual);
  }
  // Only reviewed MERP options are offered. An existing excluded value is
  // retained in its own edit dialog, never added to new characters.
  if(typeof edited==="string"&&edited.trim()&&norm(edited)!=="tbd")insert(edited,{force:true});
  return out;
}
function editedValue(app,key){
  const item=app?._actor?.items?.get?.(app?._editSkillId)??app?._sourceSkillItemData;
  if(!app?._editSkillId||pickerSkillKey(item)!==key)return null;
  return item?.system?.specialization??null;
}
function usedValues(app,key){
  // Exclude prior elections in the cultural picker and existing skills in
  // the untrained picker, as RMU does before offering new choices.
  if(!app?.__merpUiUntrainedSkillPicker) {
    return Array.from(app?._cultureGroup?.elections??[]).filter(e=>pickerSkillKey(e.skillName)===key).map(e=>e.specialization).filter(v=>typeof v==="string"&&v.trim());
  }
  return Array.from(app?._actor?.items??[]).filter(i=>i?.id!==app?._editSkillId&&i?.type==="skill"&&pickerSkillKey(i)===key).map(i=>i.system?.specialization).filter(v=>typeof v==="string"&&v.trim());
}
function configureRow(skill,app){
  const key=pickerSkillKey(skill); if(!key)return skill;
  const native=Array.isArray(skill.options)?skill.options:skill.specializations;
  // Do not replace a non-string RMU option structure we do not understand.
  if(Array.isArray(native)&&native.some(x=>typeof x!=="string"))return skill;
  const options=pickerOptions(key,native,{edited:editedValue(app,key),used:usedValues(app,key)});
  return {...skill,options,...(Array.isArray(skill.specializations)?{specializations:[...options]}:{})};
}
const prepared = new WeakMap();
const availableRows = new WeakMap();
export function preparedPickerContext(app){return prepared.get(app);}
export function patchSkillPickerRows(result,app){
  // RMU 1.4.103 untrained dialog now consumes groups[].skills directly.
  if(Array.isArray(result?.groups)) {
    const groups=result.groups.map(g=>({...g,skills:Array.isArray(g.skills)?g.skills.map(skill=>configureRow(skill,app)):g.skills}));
    return {...result,groups};
  }
  const skills=result?.skills;
  if(!Array.isArray(skills?.categories))return result;
  const next={...skills};
  for(const category of skills.categories)if(Array.isArray(skills[category]))next[category]=skills[category].map(skill=>configureRow(skill,app));
  availableRows.set(app,next);
  return {...result,skills:next};
}
export function patchSkillPickerContext(data,app){
  if(!data||typeof data!=="object")return data;
  const skill=data._selectedSkill; const key=pickerSkillKey(skill);
  const category=readablePickerLabel(skill?.category,"en");
  const catalog=availableRows.get(app);
  const rows=data._skills??catalog?.[category]??[];
  const context={key,skill,options:data._options??skill?.options??[],skillRows:Array.isArray(rows)?rows:[],data};
  prepared.set(app,context);
  if(!key||!skill)return data;
  // The native _prepareContext already consumed the filtered rows, including
  // its own initialization, selection and free-entry behaviour. Do not set
  // a default response for free-entry fields (all four RMU skills are free).
  const options=skill.options??[];
  data._options=options;data._hasOptions=options.length>0;
  if(!skill.fixedSpecializations && app._enteredSpecialization) {
    const value=app._enteredSpecialization;
    const lang=game.i18n?.lang;
    // Visible input also localized by the overlay using its actual language.
    data._enteredSpecializationLocalized=specializationLabel(key,value,lang==="fr"?"fr":"en")??value;
  }
  prepared.set(app,{...context,options});
  return data;
}
// Convert exact bilingual labels entered into a free-form field to its native
// option key. Do not intercept unknown free text or change native input mode.
export function pickerInputKey(key,options,value,lang){
  if(!key||typeof value!=="string")return null;
  const exact=options.find(v=>v===value);if(exact)return exact;
  const matches=options.filter(v=>norm(specializationLabel(key,v,lang))===norm(value));
  return matches.length===1?matches[0]:null;
}
export async function installSkillPickerSpecializations(){
  if(game.system?.id!=="rmu")return false;
  const paths=["add-untrained-skill-dialog-v2.js","culture-skill-dialog-v2.js"];
  let count=0;
  for(const file of paths){
    try{
      const path=`systems/rmu/module/apps/creation/${file}`;
      const mod=await import(foundry?.utils?.getRoute?.(path)??`/${path}`);
      const p=mod.default?.prototype;
      if(!p||typeof p._getSkillSelectionOptions!=="function"||typeof p._prepareContext!=="function")continue;
      if(p.__merpUiBilingualSkillPicker){count++;continue;}
      const get=p._getSkillSelectionOptions, prepare=p._prepareContext;
      p.__merpUiUntrainedSkillPicker=file.startsWith("add-untrained");
      p._getSkillSelectionOptions=async function(...args){return patchSkillPickerRows(await get.apply(this,args),this);};
      p._prepareContext=async function(...args){return patchSkillPickerContext(await prepare.apply(this,args),this);};
      const onInput=p._onInputChange;
      if(typeof onInput==="function")p._onInputChange=async function(event,...args){
        const context=prepared.get(this);
        if(event?.target?.id==="selections"&&context?.key){
          const value=event.target.value;
          const native=pickerInputKey(context.key,context.options,value,"fr")??pickerInputKey(context.key,context.options,value,"en");
          if(native){event.preventDefault();this._enteredSpecialization=native;if(this._response)this._response.specialization=native;return;}
        }
        return onInput.call(this,event,...args);
      };
      p.__merpUiBilingualSkillPicker=true;count++;
    }catch(error){console.warn("merp-ui | Specialization picker unavailable",file,error);}
  }
  console.info(`merp-ui | Skill specialization pickers installed (${count}/2)`);
  return count===2;
}
const cultureAliases=new Set(["own culture","culture d'origine","propre culture","culture propre"]);
export const isOwnCulture=value=>cultureAliases.has(norm(value));
async function identityIndex(){
  try {
    const data = await loadModuleJson("data/merp-rmu/identity-localizations.json", { readOnly: true });
    return data.entries ?? [];
  } catch { return []; }
}
export function cultureLabelFromIndex(actor,entries,lang){
  const items=Array.from(actor?.items??[]).filter(i=>i?.type==="culture");
  if(items.length!==1)return null;
  const item=items[0];const name=readablePickerLabel(item.name,lang);if(!name)return null;
  const flags=item.flags?.["merp-ui"]??{};
  const keys=[flags.canonicalKey,flags.key,flags.compendiumSourceKey].filter(Boolean);
  const cultures=entries.filter(e=>e.type==="culture");
  // The Kirani profiles have different adolescent training, not separate peoples.
  if(keys.some(k=>/^culture-human-kirani-(tuktan|koronande)(?:-age-[1-4])?$/.test(k)))return "Kirani";
  const matches=cultures.filter(e=>Object.values(e.names??{}).some(n=>norm(n)===norm(name)));
  const keyed=cultures.filter(e=>e.keys?.some(k=>keys.includes(k)));
  const names=new Set((keyed.length?keyed:matches).map(e=>e.names?.[lang]).filter(Boolean));
  return names.size===1?[...names][0]:name;
}
export async function ownCultureLabel(app,lang){
  const actor=[app?._actor,app?.actor,app?.document,app?.object].find(a=>a?.documentName==="Actor");
  if(!actor)return null;
  return cultureLabelFromIndex(actor,await identityIndex(),lang);
}
