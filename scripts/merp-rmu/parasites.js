// Only the active GM manages attachments. HP and round timing belong to RMU.
const ns="merp-ui", field="parasites", pending=new Map(), contacts=new Map();
const gm=()=>game.system.id==="rmu" && game.user.isGM && (game.users.activeGM?.id??game.user.id)===game.user.id;
const tr=(fr,en)=>game.i18n.lang==="fr"?fr:en;
const kind=t=>t?.actor?.flags?.[ns]?.creatureProfile;
const rate=t=>kind(t)==="leech"?1:kind(t)==="lamprey"?2:0;
const sources=e=>e?.flags?.[ns]?.[field]??[];
const mark=e=>e?.flags?.[ns]?.parasiteSource;
const grip=a=>a?.effects.find(e=>e.name==="Grappled" && !e.disabled && e.system.value>0);
const address=uuid=>{const [,scene,,token]=uuid.split(".");return game.scenes.get(scene)?.tokens.get(token)};
const active=t=>rate(t)>0 && !t.combatant?.defeated && (t.actor.system.health?.hp?.value??1)>0;
let queue=Promise.resolve();
function run(job) {
  if(!gm())return;
  queue=queue.then(()=>gm()&&job()).catch(e=>{
    console.error("MERP-ui | parasites",e);
    ui.notifications.warn(tr("Vérifier la fixation du parasite.","Check the parasite attachment."));
  });
  return queue;
}
async function reconcile(a,exclude=null) {
  if(!a || a.pack)return;
  const g=grip(a);
  const links=new Map(sources(g).filter(x=>x.uuid!==exclude && active(address(x.uuid))).map(x=>[x.uuid,x]));
  if(g && links.size!==sources(g).length)await g.setFlag(ns,field,[...links.values()]);
  const remove=[],updates=[];
  for(const e of a.effects){
    const id=mark(e);
    if(!id || e.name!=="Bleed")continue;
    if(!links.has(id)){remove.push(e.id);continue}
    const n=rate(address(id));
    if(e.disabled||e.system.paused||e.system.value!==n)updates.push({_id:e.id,disabled:false,"system.paused":false,"system.value":n});
    links.delete(id);
  }
  if(remove.length)await a.deleteEmbeddedDocuments("ActiveEffect",remove);
  if(updates.length)await a.updateEmbeddedDocuments("ActiveEffect",updates);
  if(!links.size)return;
  const {createBleedEffect}=await import(new URL("../../../../systems/rmu/module/conditions/bleed.js",import.meta.url).href);
  const add=[];
  for(const x of links.values()){
    const src=address(x.uuid);
    if(!active(src)||!sources(grip(a)).some(y=>y.uuid===x.uuid))continue;
    const effect=createBleedEffect(a.system.health.hp.max,x.location,{
      effect:"Bleed",value:rate(src),description:rate(src)===1?tr("Sangsue fixée","Attached leech"):tr("Lamproie fixée","Attached lamprey"),
      injuryId:game.time.serverTime+add.length
    });
    effect.flags[ns]={parasiteSource:x.uuid};
    add.push(effect);
  }
  if(add.length)await a.createEmbeddedDocuments("ActiveEffect",add);
}
function hosts(src){
  return [...new Set(src.parent.tokens.contents.map(t=>t.actor).filter(a=>a&&
    (sources(grip(a)).some(x=>x.uuid===src.uuid)||a.effects.some(e=>mark(e)===src.uuid))))];
}
async function attach(src,victim,location){
  const a=victim?.actor,g=grip(a);
  if(!active(src)||!g||a.uuid===src.actor.uuid||src.parent.id!==victim.parent.id)return;
  for(const old of hosts(src))if(old.uuid!==a.uuid)await reconcile(old,src.uuid);
  if(!sources(g).some(x=>x.uuid===src.uuid))await g.setFlag(ns,field,[...sources(g),{uuid:src.uuid,location:location??null}]);
  await reconcile(a);
}
function pair(result){
  if(!result?.effects?.some?.(e=>e.effect==="Grappled"&&e.value>0))return;
  for(const scene of game.scenes){
    const src=scene.tokens.get(result.attackerTokenId),victim=scene.tokens.get(result.defenderTokenId);
    if(rate(src)&&victim?.actor)return {src,victim,location:result.location};
  }
}
// RMU clears result when it closes the card. Remember it only until the GM's successful update.
Hooks.on("preUpdateChatMessage",(msg,delta)=>{
  if(!gm()||msg.flags.rmu?.applied||!(delta.flags?.rmu?.applied??delta["flags.rmu.applied"]))return;
  const p=pair(msg.flags.rmu?.result);
  if(!p||!grip(p.victim.actor))return;
  const time=contacts.get(p.victim.actor.uuid);
  if(!time||Date.now()-time>30000)return;
  pending.set(msg.id,p);
  setTimeout(()=>{if(pending.get(msg.id)===p)pending.delete(msg.id)},30000);
});
Hooks.on("updateChatMessage",(msg,delta,opts,uid)=>{
  const p=pending.get(msg.id);
  if(!p||!msg.flags.rmu?.applied||uid!==game.user.id)return;
  pending.delete(msg.id);contacts.delete(p.victim.actor.uuid);
  run(()=>attach(p.src,p.victim,p.location));
});
function changed(e,delta,opts,uid){
  if(!gm()||!e.parent?.effects||e.parent.pack)return;
  if(e.name==="Grappled" && uid===game.user.id && (delta===null||delta?.system?.value!=null||delta?.["system.value"]!=null)){
    contacts.set(e.parent.uuid,Date.now());
  }
  if(e.name==="Grappled"||mark(e))run(()=>reconcile(e.parent));
}
Hooks.on("createActiveEffect",(e,o,u)=>changed(e,null,o,u));
Hooks.on("updateActiveEffect",changed);
Hooks.on("deleteActiveEffect",e=>changed(e,{}));
function clearSource(t){if(t&&gm())run(async()=>{for(const a of hosts(t))await reconcile(a,t.uuid)})}
Hooks.on("deleteToken",t=>{if(rate(t)||t.actorId)clearSource(t)});
Hooks.on("updateCombatant",(c,d)=>{if(d.defeated&&rate(c.token))clearSource(c.token)});
Hooks.on("updateActor",a=>{if(!gm()||!rate({actor:a}))return;
  if(a.isToken){if(!active(a.token))clearSource(a.token);return}
  if(a.system.health?.hp?.value<=0)for(const scene of game.scenes)for(const t of scene.tokens)
    if(t.actorLink&&t.actorId===a.id)clearSource(t)});
function restore(){
  if(!gm())return;
  const actors=new Set(game.actors.contents);
  for(const scene of game.scenes)for(const t of scene.tokens)if(t.actor)actors.add(t.actor);
  for(const a of actors)if(a.effects.some(e=>mark(e)||sources(e).length))run(()=>reconcile(a));
}
Hooks.once("ready",restore);
Hooks.on("userConnected",restore);
// Individual removal is necessary because RMU combines all grapples in one effect.
Hooks.on("renderTokenHUD",(hud,html)=>{
  const src=hud.object?.document??hud.object;
  if(!gm()||!rate(src))return;
  const root=html?.querySelector?html:html?.[0];
  const col=root?.querySelector(".col.left, .left, .col");
  if(!col||col.querySelector("[data-merp-parasite]"))return;
  const button=document.createElement("button");
  button.type="button";button.className="control-icon";button.dataset.merpParasite="1";
  function refresh(){
    const on=hosts(src).length>0;
    button.classList.toggle("active",on);
    button.title=on?tr("Détacher ce parasite","Detach this parasite"):tr("Fixer à la cible saisie","Attach to grappled target");
    button.setAttribute("aria-label",button.title);
    button.innerHTML='<i class="fa-solid fa-droplet"></i>';
  }
  refresh();
  button.addEventListener("click",ev=>{
    ev.preventDefault();ev.stopPropagation();
    if(button.disabled)return;
    button.disabled=true;
    run(async()=>{
      const list=hosts(src);
      if(list.length){for(const a of list)await reconcile(a,src.uuid)}
      else {
        const targets=Array.from(game.user.targets,t=>t.document);
        if(targets.length!==1||!grip(targets[0].actor)||!active(src)||src.actor.uuid===targets[0].actor.uuid)
          return ui.notifications.warn(tr("Ciblez une seule victime sous saisie.","Target one grappled victim."));
        await attach(src,targets[0],null);
      }
    })?.finally(()=>{button.disabled=false;refresh()});
  });
  col.append(button);
});
