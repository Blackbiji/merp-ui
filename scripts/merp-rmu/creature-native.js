import { configuredContentLanguage } from "./localization.js";
import { profiles, references, creatureSpellUuids } from "./creature-profiles.js";
import { equivalentJournalHtml } from "./html-equivalence.js";

const ns="merp-ui", actors="merp-ui.merp-ui-creatures", books="merp-ui.merp-ui-bestiary";
const oldName="MERP-RMU — Bestiaire / Bestiary";
const folderId=x=>x?.folder?.id ?? x?.folder ?? null;
const journalUuid=p=>"Compendium."+books+".JournalEntry."+p.journal;

const link=(uuid,label)=>"<p>@UUID["+uuid+"]{"+label+"}</p>";
let lastWarning="";

export async function regroupBestiary(book) {
  const all=game.folders.contents.filter(f=>f.type==="Compendium");
  const main=game.packs.get(actors);
  const owners=all.filter(f=>["MERP-ui","MERP-RMU"].includes(f.name));
  let dest=owners.find(f=>f.id===folderId(main)) ?? owners.find(f=>f.name==="MERP-ui") ?? owners[0];
  const old=all.filter(f=>f.name===oldName);
  const related=[main,game.packs.get("merp-ui.merp-ui-lore"),book].filter(Boolean);
  if (!dest && related.every(p=>!folderId(p)||old.some(f=>f.id===folderId(p)))) {
    dest=await Folder.create({name:"MERP-ui",type:"Compendium",sorting:"m"});
  }
  if (!dest) return;
  for (const pack of related) {
    if (!folderId(pack)||old.some(f=>f.id===folderId(pack))) await pack.setFolder(dest.id);
  }
  for (const f of old) {
    if (game.packs.contents.some(p=>folderId(p)===f.id) ||
        game.folders.contents.some(child=>folderId(child)===f.id) ||
        f.contents?.length || f.children?.length) continue;
    await f.delete({deleteSubfolders:false,deleteContents:false});
  }
}

async function edit(pack,fn) {
  const locked=pack.locked;
  try {
    if (locked) await pack.configure({locked:false});
    await fn();
  } finally {
    if (locked && !pack.locked) await pack.configure({locked:true});
  }
}


async function sourceItem(name,cache) {
  if (cache.has(name)) return cache.get(name);
  const [uuid,type,canonical=name]=references[name];
  const [,owner,pack,,id]=uuid.split(".");
  const source=await game.packs.get(owner+"."+pack)?.getDocument(id);
  const raw=source?.toObject();
  if (!raw || raw.type!==type || (raw.name!==canonical && source.name!==canonical))
    throw Error(name+" · "+uuid+" · "+(raw?.name??"introuvable / missing"));
  cache.set(name,raw);
  return raw;
}
function assemble(p,items) {
  let seq=0;
  function item(name) {
    const data=foundry.utils.deepClone(items.get(name));
    data._id=p.actor.slice(0,13)+String(++seq).padStart(3,"0");
    delete data._stats;
    delete data.ownership;
    data.folder=null;
    data.flags??={};
    data.flags.rmu??={};
    data.flags.rmu.origin={uuid:references[name][0]};
    return data;
  }
  const embedded=[];
  for (const [key,ranks] of Object.entries(p.skills)) {
    const [name,specialization]=key.split(":");
    const skill=item(name);
    skill.system.ranks=ranks;
    if (p.adjust?.[key]!=null) skill.system.otherBonus=p.adjust[key];
    if (specialization && name!=="Unarmed") skill.system.specialization=specialization;
    else if (specialization) {
      const row=skill.system.attacks?.find(x=>x.name===specialization);
      const attackUUID=references[specialization][0];
      if (row?.attackUUID && row.attackUUID!==attackUUID) throw Error("Attack UUID · "+specialization);
      Object.assign(skill.system,{specialization,attackUUID,stat:row?.stat??(specialization==="Wrestling"?"Ag":"St")});
    }
    embedded.push(skill);
  }
  for (const [name,tier,specialization] of p.talents) {
    const talent=item(name);
    if (tier>talent.system.maxTier) throw Error(name+" · "+tier);
    talent.system.tier=tier;
    if (specialization) talent.system.skill={category:"Combat Training",trainingGroup:"Unarmed",name:"Unarmed",specialization};
    const sys=talent.system;
    const mods=sys.modifiers??=[];
    if (name==="Elemental Touch" && p.family==="dead") {
      Object.assign(mods.find(m=>m.type==="critical"),{critical:"Cold",severity:tier===1?"A":"B",isWeapon:false});
    }
    if (name==="Proof, Weapon" && (p.family==="nine" || p.key==="nazgul")) {
      mods.find(m=>m.effect==="Proof").effectType="magic";
    }
    if (name==="Innate Spell" && p.treeSpells) {
      const {listName,spellName}=p.treeSpells[tier];
      const spellListUuid=creatureSpellUuids[listName];
      const mod=mods.find(m=>m.type==="innate-spell");
      if (!spellListUuid || !mod) throw Error(p.key+" · "+spellName);
      Object.assign(mod,{linkField:"skill",skillCategory:"Spellcasting",skillName:"Base",hasSpecialization:true,specialization:listName,spellListUuid,spellName});
    }
    if (name==="Innate Spell" && p.key==="swamp-star") {
      Object.assign(mods.find(m=>m.type==="innate-spell"),{linkField:"skill",skillCategory:"Spellcasting",skillName:"Base",hasSpecialization:true,specialization:"Lofty Bridge",spellListUuid:creatureSpellUuids["Lofty Bridge"],spellName:"Leaving I"});
    }
    if (name==="Walking, Quadrupedal") {
      const move=mods.find(m=>m.type==="movement");
      if (!move) throw Error("Movement · "+p.key);
      Object.assign(move,{crl1BMR:p.bmr,crl1MaxPace:p.pace});
    }
    if (name==="Attack Sequence") {
      const follow=mods.find(m=>m.type==="attack-sequence");
      if (!follow) throw Error("Attack Sequence");
      if (p.sequence?.length) Object.assign(follow,{specialization1:p.sequence[0],specialization2:p.sequence[1]});
      else if (p.family==="cat") Object.assign(follow,{specialization1:"Claw",specialization2:"Bite"});
      else Object.assign(follow,{specialization1:"Wrestling",specialization2:p.family==="bear"?"Bite":"Crush"});
    }
    if (name==="Increased Reach") {
      let reach=mods.find(m=>m.type==="reach");
      if (!reach) {reach={type:"reach",bonus:5,bonusUnit:"size",requires:"unarmed"};mods.push(reach);}
      Object.assign(reach,{linkField:"skill",skillCategory:"Combat Training",skillName:"Unarmed",hasSpecialization:true,specialization});
    }
    if (name==="Control Difficulty"||name==="Control Submission") {
      const value=String((name==="Control Difficulty"?-5:5)*tier);
      if (!mods.length) mods.push({type:"specialty",requires:"note",linkField:"value",value});
    }
    if (name==="Climbing, Claw") {
      const mode=mods.find(m=>m.type==="movement");
      if (!mode) throw Error(name);
      Object.assign(mode,{crl1BMR:p.family==="cat"?Math.round(p.bmr/2):p.key==="black-bear"?18:15,crl1MaxPace:"Walk"});
    }
    if (name==="Life Sense") sys.notes="Endor · 15 m / 50 ft · Meneur / GM";
    if (name==="Burrowing, Earth") sys.notes="Terre et roche friable au jugement du Meneur / Soil and friable rock at the GM’s discretion";
    if (name==="Hibernation") sys.notes="Hiver / Winter";
    if (name==="Pounce Jump" && p.key==="chatmoig") sys.notes="Bond / Leap · 46 m horizontal · 12 m vertical · Meneur / GM";
    if (p.moves?.[name]) {
      const mode=mods.find(m=>m.type==="movement" || m.type==="movement-table");
      if (!mode) throw Error("Movement · "+name);
      const [rate,pace]=p.moves[name];
      Object.assign(mode,{crl1BMR:rate,crl1MaxPace:pace});
      if (rate===1 && name==="Swimming") Object.assign(mode,{type:"movement",bmr:1,maxPace:pace});
    }
    const note=p.details?.[name];
    if (note) {
      sys.notes=note;
      if (["Wing Buffeting","Invisibility Sense","Cry, Fear"].includes(name) && p.family==="fauna" && !mods.length) {
        sys.modifiers=[{type:"specialty",requires:"note",linkField:"value",value:note}];
      }
      if (name==="Poison Injection") {
        const rider=mods.find(m=>m.type==="rider" && m.riderType==="poison");
        if (!rider || !p.poisonType) throw Error("Poison Injection · "+p.key);
        Object.assign(rider,{trigger:"critical",poisonType:p.poisonType});
      }
    }
    if (p.family==="demon" && name==="Immunity, Elemental") {
      const fire=mods.find(m=>m.type==="immunity"&&m.effect==="Element");
      if (!fire) throw Error("Element · "+p.key);
      Object.assign(fire,{linkField:"value",values:["fire"]});
    }
    if (p.balrogMagic || p.demonMagic?.bolt) {
      if (name==="Elemental Bolt") sys.attack=foundry.utils.deepClone((p.balrogMagic??p.demonMagic).bolt);
      if (name==="Elemental Internals" || name==="Aura, Critical") {
        const rule=mods.find(m=>m.type==="critical");
        if (!rule) throw Error(name+" · "+p.key);
        Object.assign(rule,{critical:"Heat",severity:"ABCDE"[tier-1]});
        if (name==="Elemental Internals") rule.isWeapon=true;
      }
    }
    if (p.family==="dragon") {
      if (name==="Increase Cone" || name==="Increase Range") {
        const type=name==="Increase Cone"?"cone-width":"range-factor";
        const modifier=mods.find(m=>m.type===type);
        if (!modifier || !p.breathTables["Elemental Cone"]) throw Error(name+" · "+p.key);
        modifier.value="Elemental Cone";
      }
      if (p.breathTables[name]) sys.attack=foundry.utils.deepClone(p.breathTables[name]);
      if (name==="Immunity, Elemental") {
        const immunity=mods.find(m=>m.type==="immunity"&&m.effect==="Element");
        Object.assign(immunity,{linkField:"value",values:[p.element]});
      }
      if (name==="Weak Spot") {
        const location="Poitrine gauche / Left breast";
        sys.notes=location;
        sys.modifiers=[{type:"specialty",requires:"note",linkField:"value",value:location}];
      }
    }
    if (p.family==="giant" && name==="Increase Range") {
      const pick=mods.find(m=>m.type==="range-factor");
      if (!pick) throw Error("Increase Range · "+p.key);
      pick.value="Rock Heaving";
    }
    if (p.family==="dead" && name==="Life Drain, Aura") sys.modifiers=[...(sys.modifiers??[]).filter(m=>m.type!=="life-drain"),{type:"life-drain",stat:"Co"}];
    if (p.lightning?.[name]) sys.attack=foundry.utils.deepClone(p.lightning[name]);
    embedded.push(talent);
  }
  for (const weapon of p.gear??[]) {
    const equipment=item(weapon);
    if (p.readyWeapon && equipment.type==="weapon") {
      equipment.system.equipped=weapon===p.readyWeapon?"equipped":"carried";
    }
    if (p.family==="giant") {
      const sys=equipment.system;
      sys.itemSize="Large";sys.sized=true;
      sys.equipped=equipment.name.endsWith("Rock")?"carried":"equipped";
      if (sys.bearer) sys.bearer.size="Large";
      if (equipment.type==="armor" && sys.fit) sys.fit.autoFitToItemSize=true;
    }
    if (["dead","pukel"].includes(p.family)) equipment.system.equipped="equipped";
    if (p.family==="nine") {
      const row=p.kit[weapon];
      equipment.system.equipped=row.ready?"equipped":"carried";
      equipment.system.magical={...equipment.system.magical,bonus:row.bonus};
      equipment.name+=" · "+row.title;
    }
    embedded.push(equipment);
  }
  return embedded;
}

function presentation(p,journal,lang) {
  const local=journal.flags[ns].compendiumLocalizations[lang];
  if (p.family==="nine") return {name:local.name,description:p.description[lang],notes:p.notes[lang]};
  if (p.names) {
    const fr=lang==="fr";
    const quote=(title,body)=>"<blockquote><h4><strong>"+title+"</strong></h4><p>"+body+"</p></blockquote>";
    const description=quote(fr?"À lire ou paraphraser aux joueurs":"Read or paraphrase to the players","<em>"+p.read[lang]+"</em>")+link(journalUuid(p),local.name);
    const notes=quote(fr?"Savoirs et mise en scène":"Lore and portrayal",p.lore[lang]);
    return {name:p.names[lang],description,notes};
  }
  const text=local.pages[0].text.content;
  let intro=text.match(/<blockquote>[\s\S]*?<\/blockquote>/)?.[0];
  let lore=text.match(/<blockquote>[\s\S]*?<\/blockquote>/g)?.[1];
  if (!intro || !lore) throw Error(p.key);
  if (p.intro) intro=intro.replace(/<p>[\s\S]*<\/p>/,"<p><em>"+p.intro[lang]+"</em></p>");
  if (p.manual) lore+="<p><strong>"+(lang==="fr"?"Meneur":"GM")+"</strong> · "+p.manual[lang]+"</p>";
  if (p.supplement) lore+=p.supplement[lang];
  return {name:p.labels?.[lang]??local.name,description:intro+link(journalUuid(p),local.name),notes:lore};
}

async function resources(lang) {
  const rules=game.packs.get("merp-ui.merp-rmu-rules");
  const doc=await rules?.getDocument("MerpResources230");
  if (!doc) return;
  const tr=foundry.utils.deepClone(doc.flags[ns].compendiumLocalizations);
  let changed=false;
  for (const [l,old,next] of [["fr","En préparation","Liens à venir"],["en","In preparation","Links coming soon"]]) {
    const text=tr[l].pages[0].text;
    if (!text.content.includes(old+" · <em>Adventure at Minas Anghen")) continue;
    text.content=text.content.replace(old+" · <em>Adventure at Minas Anghen",next+" · <em>Adventure at Minas Anghen");
    changed=true;
  }
  if (changed) await updatePage(rules,doc,tr,lang,{});
}

async function updatePage(pack,doc,tr,lang,flags) {
  const page=doc.pages.contents[0];
  const content=tr[lang].pages[0].text.content;
  await edit(pack,async()=>{
    const options={render:false,merpUiCompendiumPackMaintenance:true};
    await doc.update({"flags.merp-ui.compendiumLocalizations":tr,...flags},options);
    if (!equivalentJournalHtml(page.text.content,content)) {
      await JournalEntryPage.updateDocuments([{_id:page.id,"text.content":content}],{parent:doc,...options});
    }
  });
}

const count=p=>Object.keys(p.skills).length+p.talents.length+(p.gear?.length??0);
const itemId=(p,n)=>p.actor.slice(0,13)+String(n).padStart(3,"0");
function complete(p,items) {
  return Array.from({length:count(p)},(_,i)=>itemId(p,i+1)).every(id=>items.has(id));
}
const magicOf=p=>p.dragonMagic??p.balrogMagic??p.demonMagic??p.spiderMagic??p.deadMagic??(p.family==="nine"?p:null);
const individualSpells=p=>p.treeSpells??(p.key==="swamp-star"?{3:{listName:"Lofty Bridge",spellName:"Leaving I"}}:{});
const requiredMagic=new Map(profiles.map(p=>{
  const magic=magicOf(p);
  const rows=Object.entries(magic?.lists??{}).map(([name,rank])=>({name,rank,type:magic.innate?"innate-spell-list":"skill"}));
  for (const [tier,spell] of Object.entries(individualSpells(p))) {
    rows.push({name:spell.listName,rank:Number(tier),type:"innate-spell",spell:spell.spellName});
  }
  return [p.key,rows];
}));

// Embedded document IDs can be regenerated during import. Match source UUIDs and ranks.
const unavailableSources=new Set();
function checkMagic(p,items) {
  const required=requiredMagic.get(p.key);
  let lists=0, missing="";
  const spellLaw=game.modules.get("rmu-spell-law")?.active;
  for (const row of required) {
    const uuid=creatureSpellUuids[row.name];
    const [,owner,collection,,id]=(uuid??"").split(".");
    const pack=game.packs.get(owner+"."+collection);
    const available=spellLaw && uuid && pack && !unavailableSources.has(uuid) &&
      !(pack.index?.size && !pack.index.has(id));
    const ok=available && items.some(item=>{
      const s=item.system;
      if (row.type==="skill") return item.type==="skill" && s?.spellListUuid===uuid && s.ranks>=row.rank;
      if (item.type!=="talent" || !s) return false;
      const single=row.type==="innate-spell";
      if (single ? s.tier!==row.rank : !(s.tier>=row.rank)) return false;
      return s.modifiers?.some(m=>m.type===row.type && m.spellListUuid===uuid &&
        (!single || m.spellName===row.spell));
    });
    if (!ok) missing ||= row.spell??row.name;
    else if (!row.spell) lists++;
  }
  return {missing,lists};
}
function coreComplete(p,items) {
  const origins=new Map();
  for (const i of items) {
    const uuid=i.flags?.rmu?.origin?.uuid;
    if (uuid) origins.set(uuid,(origins.get(uuid)??0)+1);
  }
  const names=[...Object.keys(p.skills).map(k=>k.split(":")[0]),...p.talents.map(t=>t[0]),...(p.gear??[])];
  return names.every(name=>{
    const uuid=references[name]?.[0], left=origins.get(uuid)??0;
    if (!left) return false;
    origins.set(uuid,left-1);
    return true;
  });
}
Hooks.on("preCreateActor",(actor,data)=>{
  const key=actor.flags?.[ns]?.creatureProfile??data?.flags?.[ns]?.creatureProfile;
  const p=profiles.find(x=>x.key===key);
  if (!p || actor.pack) return;
  const raw=data?.items??actor.items;
  const items=Array.from(raw?.values?.()??raw??[]);
  const fr=configuredContentLanguage()==="fr";
  let reason;
  if (!game.modules.get("rmu-creature-law")?.active) {
    reason=fr?"Activez Creature Law puis rechargez le monde.":"Enable Creature Law and reload the world.";
  } else if (requiredMagic.get(key).length && !game.modules.get("rmu-spell-law")?.active) {
    reason=fr?"Activez Spell Law puis rechargez le monde.":"Enable Spell Law and reload the world.";
  } else if (!coreComplete(p,items)) {
    reason=fr?"Profil incomplet. Attendez la fin de l’initialisation du bestiaire.":"Incomplete profile. Wait for bestiary setup to finish.";
  } else {
    const {missing}=checkMagic(p,items);
    if (missing) reason=fr?"Magie incomplète ("+missing+"). Attendez la fin de la synchronisation ou vérifiez les compendiums de sorts.":"Missing magic ("+missing+"). Wait for setup or check the spell packs.";
  }
  if (reason) {
    ui.notifications.warn("MERP-ui · "+actor.name+" · "+reason);
    return false;
  }
});

let lastSummary="";
async function reportProfiles(pack,lang,failures,changed) {
  const fr=lang==="fr";
  const enabled=game.modules.get("rmu-creature-law")?.active;
  const index=await pack.getIndex();
  let ready=0, casters=0, lists=0;
  // The original Wolf and Warg are already equipped in the distributed pack.
  for (const id of ["c3dc7a6cd951aeb7","d07e6c04d7ed118e"]) {
    if (index.has(id) && (await pack.getDocument(id))?.items.size) ready++;
    else failures.push("Actor · "+id);
  }
  if (enabled) for (const p of profiles) {
    const a=await pack.getDocument(p.actor);
    if (!a || a.flags?.[ns]?.creatureProfile!==p.key || !complete(p,a.items)) continue;
    const items=Array.from(a.items.values());
    const {missing,lists:n}=checkMagic(p,items);
    lists+=n;
    if (missing || !coreComplete(p,items)) {
      if (!failures.length) failures.push(p.key+" · "+(missing||"Creature Law"));
      continue;
    }
    ready++;
    if (magicOf(p)) casters++;
  }
  const total=profiles.length+2;
  const summary=fr ? ready+"/"+total+" créatures prêtes · "+casters+" profils à listes · "+lists+" listes associées"
                   : ready+"/"+total+" creatures ready · "+casters+" profiles with lists · "+lists+" list assignments";
  if (ready!==total && !failures.length) failures.push(fr?"Initialisation incomplète":"Setup incomplete");
  const message=failures.join(" | ");
  if (message) {
    if (message!==lastWarning || summary!==lastSummary) {
      console.error("MERP-ui | Bestiary",failures);
      ui.notifications.warn("MERP-ui · "+summary+" · "+failures[0],{permanent:true});
    }
  } else if (changed || lastWarning || !lastSummary) {
    ui.notifications.info("MERP-ui · "+(fr?"Bestiaire opérationnel · ":"Bestiary ready · ")+summary);
  }
  lastWarning=message;
  lastSummary=summary;
}

export async function installProfiles(lang) {
  const pack=game.packs.get(actors),book=game.packs.get(books);
  if (!pack) throw Error(actors);
  const failures=[],pending=[],updates=[],cache=new Map();
  let added=0;
  for (const p of profiles) {
    try {
      const actor=await pack.getDocument(p.actor);
      if (actor?.flags?.[ns]?.creatureProfile!==p.key) throw Error("Bestiary · "+p.actor);
      if (!complete(p,actor.items)) pending.push([p,actor]);
      const doc=await book?.getDocument(p.journal);
      if (!doc) throw Error("Journal · "+p.journal);
      const old=presentation(p,doc,lang==="fr"?"en":"fr"),next=presentation(p,doc,lang);
      if (actor.name===old.name) {
        const patch={_id:p.actor};
        if (actor.name!==next.name) patch.name=next.name;
        if (patch.name && actor.prototypeToken?.name===old.name) patch["prototypeToken.name"]=next.name;
        for (const field of ["description","notes"]) {
          if (!equivalentJournalHtml(actor.system[field],next[field]) && equivalentJournalHtml(actor.system[field],old[field])) patch["system."+field]=next[field];
        }
        if (Object.keys(patch).length>1) updates.push(patch);
      }
    } catch (e) { failures.push(p.key+" · "+e.message); }
  }
  const enabled=game.modules.get("rmu-creature-law")?.active;
  if (!enabled) failures.push("Creature Law · rmu-creature-law");
  if (updates.length || (pending.length && enabled)) {
    await edit(pack,async()=>{
      if (enabled) for (const [p,actor] of pending) {
        try {
          const names=new Set(p.talents.map(([n])=>n));
          for (const key of Object.keys(p.skills)) {
            const [group,spec]=key.split(":");
            names.add(group);
            if (group==="Unarmed"&&spec) names.add(spec);
          }
          for (const n of p.gear??[]) names.add(n);
          for (const name of names) await sourceItem(name,cache);
          const missing=assemble(p,cache).filter(i=>!actor.items.has(i._id));
          if (missing.length) await actor.createEmbeddedDocuments("Item",missing,{keepId:true,render:false});
          if (!complete(p,actor.items)) throw Error("Items · "+actor.items.size+"/"+count(p));
          added++;
        } catch(e) {
          failures.push(p.key+" · "+e.message);
          console.error("MERP-ui | "+p.key,e);
        }
      }
      if (updates.length) await Actor.updateDocuments(updates,{pack:actors,render:false});
    });
  }
  if(enabled && game.modules.get("rmu-spell-law")?.active) {
    try { added+=await equipCreatureLists(pack,cache,failures); } catch(e){ failures.push("Spell Law · "+e.message); }

  }
  if (added || updates.length) {
    const apps=pack.apps instanceof Map?[...pack.apps.values()]:Object.values(pack.apps??{});
    for (const app of apps) if (app.rendered) app.render({force:true});
  }
  if(enabled && !game.modules.get("rmu-spell-law")?.active) failures.unshift(lang==="fr"?"Activez Spell Law et rechargez le monde.":"Enable Spell Law and reload the world.");
  await reportProfiles(pack,lang,failures,added>0);
  await resources(lang);
}

async function equipCreatureLists(pack,cache,failures) {
  const sources=new Map(), work=[];
  const merpKeys={
  "Essence Imbedding": "alchemist-essence-imbedding",
  "Enchanting Ways": "alchemist-enchanting-ways",
  "Organic Skills": "alchemist-organic-skills",
  "Inorganic Skills": "alchemist-inorganic-skills",
  "Liquid/Gas Skills": "alchemist-liquid-gas-skills",
  "Lores": "bard-lores",
  "Nature's Summons": "ranger-natures-summons",
  "Nature's Movement/Senses": "animist-natures-movement-senses"
};
  for(const [name,uuid] of Object.entries(creatureSpellUuids)){
    const [,owner,collection,,id]=uuid.split(".");
    let doc;
    try { doc=await game.packs.get(owner+"."+collection)?.getDocument(id); }
    catch(error) { console.error("MERP-ui | "+name,error); }
    const matches=owner==="merp-ui"?doc?.flags?.[ns]?.key===merpKeys[name]:doc?.name===name;
    if(!matches || doc?.type!=="spell-list" || !doc.system.realms?.split(",").some(r=>["Essence","Mentalism","Channeling"].includes(r.trim()))){
      unavailableSources.add(uuid);failures.push(name+" · "+uuid);continue;
    }
    unavailableSources.delete(uuid);sources.set(name,doc);
  }
  for(const p of profiles.filter(magicOf)){
    try{
      const a=await pack.getDocument(p.actor);
      if(!a || !complete(p,a.items))continue;
      const batch=[], existing=new Set();
      for(const i of a.items.values()){
        if(i.system.spellListUuid)existing.add(i.system.spellListUuid);
        for(const m of i.system.modifiers??[])if(m.type==="innate-spell-list")existing.add(m.spellListUuid);
      }
      const {lists,innate}=magicOf(p);
      for(const [i,[name,ranks]] of Object.entries(lists).entries()){
        const id=itemId(p,800+Number(i)), uuid=creatureSpellUuids[name], doc=sources.get(name);
        if(!doc || existing.has(uuid))continue;
        if(a.items.has(id))throw Error("Item ID · "+id);
        // Creature Law trains Evil lists (Darkness and Dark Summons) as Base.
        const kind=innate?"Innate Spell List":doc.system.listType==="Evil"?"Base":doc.system.listType;
        const item=foundry.utils.deepClone(await sourceItem(kind,cache));
        delete item._stats;delete item.ownership;
        item._id=id;item.folder=null;item.flags??={};item.flags.rmu??={};
        item.flags.rmu.origin={uuid:references[kind][0]};
        if(innate){
          const m=item.system.modifiers.find(m=>m.type==="innate-spell-list");
          if(!m || ranks>item.system.maxTier)throw Error(kind+" · "+name);
          item.system.tier=ranks;
          Object.assign(m,{skillCategory:"Spellcasting",skillName:"Base",hasSpecialization:true,linkField:"skill",specialization:name,spellListUuid:uuid});
        }else{
          Object.assign(item.system,{specialization:name,ranks,spellListUuid:uuid,aspectList:null,archmageList:null});
        }
        batch.push(item);
      }
      if(batch.length)work.push([a,batch]);
    }catch(e){failures.push(p.key+" · "+e.message);}
  }
  if(work.length)await edit(pack,async()=>{
    for(const [a,batch] of work){
      try{await a.createEmbeddedDocuments("Item",batch,{keepId:true,render:false});}
      catch(e){failures.push(a.name+" · "+e.message);}
    }
  });
  return work.length;
}
