import { speciesTier, speciesTiers } from './species-core.js';

const apiBase = new URL('../../../../systems/rmu/module/',import.meta.url);
const systemPart = relative => import(new URL(relative,apiBase).href);
const tr = (lang,fr,en) => lang==='fr' ? fr : en;

// Look up the installed implementation, including ranks from effects.
// The tiers-only path does not roll any dice or fabricate a maneuver.
export async function countedKnowledge(derived) {
  const [{countedRanks},{knowledgeTierForRanks}]=await Promise.all([
    systemPart('rmu/skills/ranks-bonus.js'), systemPart('rmu/maneuvers/lore-knowledge.js')
  ]);
  const skill=derived.system ?? derived;
  if (!Number.isFinite(skill._totalRanks)) throw Error('RMU · Rangs indisponibles / Ranks unavailable');
  const ranks=Math.max(0,countedRanks(skill));
  if (knowledgeTierForRanks(ranks)?.value!==speciesTiers[speciesTier(ranks)]) throw Error('RMU · Knowledge Tier');
  return ranks;
}

export function manualHint(lang, modifier) {
  const eligibility=tr(lang,'Avec l’accord du Meneur, vous pouvez vous appuyer sur d’autres compétences de Connaissance en rapport avec la scène.',
      'With the GM’s approval, you may draw on other Lore skills relevant to the encounter.');
  const weights=tr(lang,'Comptez 100 % des rangs de la première compétence complémentaire, 50 % de ceux de la deuxième et 25 % de ceux de la troisième. Continuez à diviser ce pourcentage par deux pour chaque compétence suivante.',
      'Count 100% of the ranks in the first complementary skill, 50% of those in the second and 25% of those in the third. Halve the percentage again for each additional skill.');
  let instruction=tr(lang,'Ajoutez ce bonus au modificateur fixé par le Meneur et saisissez le total dans « Autre Modificateur ».',
      'Add this bonus to the modifier set by the GM and enter the total in “Other Modifier”.');
  if(modifier){
    const value=modifier>0?'+'+modifier:'−'+Math.abs(modifier);
    const kind=modifier>0?tr(lang,'un bonus','a bonus'):tr(lang,'un malus','a penalty');
    instruction=tr(lang,
      'Le Meneur a fixé '+kind+' de '+value+'. Ajoutez-y les éventuels bonus complémentaires et saisissez le total une seule fois dans « Autre Modificateur ».',
      'The GM has set '+kind+' of '+value+'. Add any complementary bonuses and enter the total once in “Other Modifier”.');
  }
  return [eligibility,weights,instruction].join('\n\n');
}

export async function performSpeciesCheck(args) {
  const [{PerformSkillOptionsDialogV2:Dialog},{rmuTokenSkillAction}]=await Promise.all([
    systemPart('apps/perform-skill-dialog.js'), systemPart('rmu/xpose/skill.js')
  ]);
  if (typeof rmuTokenSkillAction!=='function' || rmuTokenSkillAction!==game.system.api.rmuTokenSkillAction)
    throw Error(tr(args.lang,'API RMU incompatible, jet annulé.','Incompatible RMU API, roll cancelled.'));
  return withSkillDialog({...args,Dialog,invoke:request=>game.system.api.rmuTokenSkillAction(args.token,args.derived,{
    actor:args.actor, merpSpeciesRequest:request, asLore:true, maneuverType:'absolute',
    rollMode:'blind', messageMode:'blind'
  })});
}

// The RMU API prompts internally. Wait for the user's confirmation before
// creating a request or enabling blind mode, so Cancel leaves the offer usable.
export async function withSkillDialog({Dialog,actor,lang,modifier,invoke,confirmed}) {
  const original=Dialog?.asPromise;
  if(typeof original!=='function') throw Error('RMU · PerformSkillOptionsDialogV2');
  const request=foundry.utils.randomID(24);
  let matched=false,accepted=false;
  const render=(app,html)=>{
    if(app?.ctx?.maneuverOptions?.merpSpeciesRequest!==request)return;
    const root=html?.[0]??html??app.element;
    const input=root?.querySelector?.('input[name="otherMod"]');
    if(!input || root.querySelector('.merp-species-hint'))return;
    for(const key of ['maneuverType','asLore']){
      const field=root.querySelector('[name="'+key+'"]');
      if(field)field.disabled=true;
    }
    const note=input.ownerDocument.createElement('p');
    note.className='hint merp-species-hint';
    note.textContent=manualHint(lang,modifier);
    (input.closest('.rmu-card')??input.parentElement).append(note);
  };
  const wrapper=async function(ctx,...rest) {
    if(ctx?.maneuverOptions?.merpSpeciesRequest!==request)return Reflect.apply(original,this,[ctx,...rest]);
    if(matched || ctx.actor?.id!==actor.id || typeof ctx.recalcTotal!=='function')throw Error('RMU · Unexpected skill context');
    matched=true;
    const opts=await Reflect.apply(original,this,[ctx,...rest]);
    if(opts==null)return null;
    const manual=Number(opts.otherMod??0);
    if(opts!==ctx.options || opts.maneuverType!=='absolute' || !(opts.isLoreCategory||opts.asLore) || !Number.isFinite(manual))
      throw Error(tr(lang,'La manœuvre de Connaissance doit être absolue.','An absolute Lore manoeuvre is required.'));
    if(modifier!==0 && manual!==modifier){
      const agreed=await foundry.applications.api.DialogV2.confirm({
        window:{title:tr(lang,'Vérifier le modificateur','Check modifier')},
        content:'<p>'+tr(lang,
          'Le Meneur a fixé un modificateur de '+modifier+'. Vous avez saisi '+manual+'. Ce total tient-il compte du modificateur et des éventuels bonus complémentaires ?',
          'The GM requested '+modifier+'. You entered '+manual+'. Does this total include the modifier and any approved complementary ranks?')+'</p>',
        rejectClose:false,defaultYes:false
      });
      if(!agreed)return null;
    }
    await confirmed(manual);
    accepted=true;
    return opts;
  };
  const descriptor=Object.getOwnPropertyDescriptor(Dialog,'asPromise');
  Dialog.asPromise=wrapper;
  Hooks.on('renderPerformSkillOptionsDialogV2',render);
  try{
    const value=await invoke(request);
    if(!matched || (value!=null&&!accepted))throw Error('RMU · Missing skill dialogue');
    return value;
  }finally{
    Hooks.off('renderPerformSkillOptionsDialogV2',render);
    if(Dialog.asPromise===wrapper){
      if(descriptor)Object.defineProperty(Dialog,'asPromise',descriptor);
      else delete Dialog.asPromise;
    }
  }
}
