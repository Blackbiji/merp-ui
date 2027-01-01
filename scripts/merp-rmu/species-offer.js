import { configuredContentLanguage } from './localization.js';
import { manualHint } from './species-native.js';
import { validPackSize } from './species-core.js';
import { loreIndex, fieldLabels } from './bestiary-index.js';

const tr=(fr,en)=>configuredContentLanguage()==='fr'?fr:en;
const actorPack='Compendium.merp-ui.merp-ui-creatures.Actor.';
const journalPack='Compendium.merp-ui.merp-ui-bestiary.JournalEntry.';
const pilotActors={wolf:actorPack+'c3dc7a6cd951aeb7',warg:actorPack+'d07e6c04d7ed118e'};
const journalSubjects=new Map([['e1b4b7102b24fda5','wolf'],['ec5dc220caeaa71e','warg']]);
for(const [key,entry] of Object.entries(loreIndex))journalSubjects.set(entry.id,key);

// Every variant and imported copy resolves to the same canonical source.
// The original Wolf and Warg still use their Actor-based tables.
const sourceUuid=key=>Object.hasOwn(pilotActors,key)?pilotActors[key]:journalPack+loreIndex[key].id;

export function speciesSubject(doc){
  if(doc?.documentName==='JournalEntryPage')doc=doc.parent;
  const meta=doc?.flags?.['merp-ui'];
  if(doc?.documentName==='JournalEntry'){
    const key=meta?.bestiaryKey;
    if(key==='grey-wolf')return 'wolf';
    if(typeof key==='string'&&(key==='warg'||Object.hasOwn(loreIndex,key)))return key;
    return journalSubjects.get(doc.id??doc._id);
  }
  if(doc?.type!=='Creature')return;
  const uuid=meta?.journalUuid;
  if(typeof uuid==='string'&&uuid.startsWith(journalPack)){
    const key=journalSubjects.get(uuid.slice(journalPack.length));
    if(key)return key;
  }
  if(['wolf','warg'].includes(meta?.creatureLore?.key))return meta.creatureLore.key;
  // The grey wolf has its own RMU profile and shares the original Wolf's journal.
  if(doc.id==='bd4a290276c0562f'||meta?.creatureProfile==='grey-wolf')return 'wolf';
}
// Keep controls out of the window chrome and editable journal HTML. The RMU
// action bar lives between the name and the tabs, next to the Rest control.
function offerSlot(root,journal){
  const body=root.matches?.('.window-content')?root:root.querySelector('.window-content')??root;
  if(journal){
    const entry=body.querySelector('.journal-entry-content');
    const heading=entry?.querySelector('.journal-header, header.journal-entry-header');
    if(heading && !heading.closest('[contenteditable="true"],.editor,.journal-page-content')){
      return btn=>heading.after(btn);
    }
    const pages=body.querySelector('.journal-entry-pages');
    if(pages)return btn=>pages.before(btn);
    if(entry)return btn=>entry.prepend(btn);
    // Standalone page sheets may have no entry header.
    const page=body.querySelector('.journal-page-content, .journal-page-header');
    if(page)return btn=>page.before(btn);
    if(body!==root || body.matches?.('.window-content'))return btn=>body.prepend(btn);
    return null;
  }
  const actions=body.querySelector('.rmu-action-bar[data-application-part="actionBar"], .rmu-action-bar');
  if(actions){
    const rest=actions.querySelector('.rmu-click-rest');
    return rest?btn=>rest.before(btn):btn=>actions.append(btn);
  }
  const header=body.querySelector('.sheet-header, .rmu-actor-header, .rmu-sheet-header');
  if(header)return btn=>header.after(btn);
  const tabs=body.querySelector('.rmu-navigation-container, nav.sheet-tabs');
  if(tabs)return btn=>tabs.before(btn);
  // A skill dialogue can also expose app.actor. Only real sheets get a fallback.
  if(root.matches?.('.rmu-actor-sheet, .sheet.actor') && body!==root)return btn=>body.prepend(btn);
  return null;
}

export function attachSpeciesButton(app,html,publish){
  if(!game.user?.isGM||game.system?.id!=='rmu')return;
  const doc=app.actor??app.document??app.object;
  const subject=speciesSubject(doc);
  if(!subject)return;
  const root=app.element?.querySelector?app.element:(html?.[0]??html);
  if(!root?.querySelector)return;
  const journal=['JournalEntry','JournalEntryPage'].includes(doc.documentName);
  const slot=offerSlot(root,journal);
  if(!slot)return;
  const existing=root.querySelector('[data-merp-species]');
  const label=tr('Identifier · Connaissance','Identify · Lore');
  const tip=tr('Cliquez pour proposer une identification ou faites glisser le bouton vers le chat.',
    'Click to offer an identification check or drag the button to chat.');
  if(existing?.dataset.merpSubject===subject){
    existing.textContent=label;
    existing.title=tip;
    return;
  }
  existing?.remove();
  const button=root.ownerDocument.createElement('button');
  button.type='button';
  button.dataset.merpSpecies='offer';
  button.dataset.merpSubject=subject;
  button.className='merp-lore-identify '+(journal?'merp-lore-journal':'merp-lore-actor');
  button.textContent=label;
  button.title=tip;
  button.draggable=true;
  button.addEventListener('dragstart',e=>{
    e.stopPropagation();
    e.dataTransfer.effectAllowed='copy';
    e.dataTransfer.setData('application/x-merp-ui-lore',JSON.stringify({sourceActorUuid:sourceUuid(subject),loreKey:'creature'}));
  });
  button.addEventListener('click',e=>{
    e.preventDefault();e.stopPropagation();
    void publish(doc,'creature');
  });
  slot(button);
}
export function specialtyFor(value,subject){
  const key=String(value??'').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/^(creature lore|savoir en creatures|connaissance des (?:betes|creatures))\s*[:/—-]\s*/,'')
    .replace(/\s*\((?:classification merp\/ice|merp\/ice classification)\)$/,'')
    .replace(/\s*[-–—]\s*general$/,'');
  if(['wolf','wolves','loup','loups'].includes(key))return 'wolves';
  if(['warg','wargs','ouargue','ouargues'].includes(key))return 'wargs';
  if(subject==='wolf'&&['meat-eaters','carnivores','apsanakuni (meat-eaters)','apsanakuni (carnivores)'].includes(key))return 'general';
  if(subject==='warg'&&['undead beings','morts-vivants','etres morts-vivants'].includes(key))return 'general';
  return 'other';
}

const guideUuid='Compendium.merp-ui.merp-rmu-rules.JournalEntry.MerpSkillChecks2';

async function openSkillChecks(event) {
  event.preventDefault();
  event.stopPropagation();
  try {
    const guide=await fromUuid(guideUuid);
    if(!guide?.sheet?.render)throw Error('Missing skill checks guide');
    await guide.sheet.render({force:true});
  } catch(error) {
    console.warn('[merp-ui] Skill Checks',error);
    ui.notifications.warn(tr('Ouvrez « Les tests de compétences » dans Règles & Références.',
      'Open “Skill Checks” in Rules & References.'));
  }
}

// DialogV2 renders the form before collecting its values. Keep each binding
// local to that form so a second GM window cannot change the first one.
function onOfferRender(event,dialog) {
  const panel=(dialog?.element??event?.target?.element??event?.target)?.querySelector?.('.merp-lore-setup');
  if(!panel || panel.dataset.bound)return;
  const mode=panel.querySelector('[name="mode"]');
  const visibility=panel.querySelector('[name="visibility"]');
  const modifier=panel.querySelector('[name="modifier"]');
  const adjust=()=>{
    const noRoll=mode.value==='tiers';
    const dark=visibility.value==='obscured';
    // Keep an entered value when switching back. Disabled fields cannot
    // prevent submission, and the submit path always zeroes it in tiers mode.
    modifier.disabled=noRoll;
    panel.querySelector('[data-lore-modifier]').hidden=noRoll;
    const show={
      sight:mode.value==='mixed'||(noRoll&&!dark),
      darkness:mode.value==='mixed'||(mode.value==='roll'&&dark),
      impossible:mode.value==='mixed'||(noRoll&&dark),
      tiers:noRoll,roll:mode.value==='roll'
    };
    for(const hint of panel.querySelectorAll('[data-lore-hint]'))hint.hidden=!show[hint.dataset.loreHint];
  };
  mode.addEventListener('change',adjust);
  visibility.addEventListener('change',adjust);
  panel.querySelector('[data-lore-guide]').addEventListener('click',openSkillChecks);
  panel.dataset.bound='yes';
  adjust();
}

export async function prepareSpeciesOffer(doc){
  const subject=speciesSubject(doc);
  if(!subject)throw Error(tr('Cette créature ne figure pas dans le bestiaire.','This creature is not in the bestiary.'));
  const entry=loreIndex[subject],pilot=Object.hasOwn(pilotActors,subject);
  const name=entry?tr(...entry.name):subject==='wolf'?tr('Loup','Wolf'):tr('Ouargue','Warg');
  const context=pilot?
    tr('Les joueurs ignorent quelle bête vous avez choisie. Vous pourrez adapter chaque réponse à la scène avant de la transmettre.',
      'The players will not know which beast you have chosen. You can adapt each reply to the encounter before sending it.'):
    tr('L’invitation ne dévoile pas l’identité de la créature. Vous pourrez modifier chaque réponse et choisir de l’envoyer ou non.',
      'The invitation keeps the creature’s identity secret. You can edit or withhold each reply before sending it.');
  const label=key=>tr(...fieldLabels[key]).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const fieldHint=!entry?'':'<p class="hint"><strong>'+tr('Spécialisation principale','Primary specialisation')+
    '</strong> · '+label(entry.primary)+(entry.related.length?'<br>'+tr('Succès absolu requis','Absolute success required')+
    ' · '+entry.related.map(label).join(', '):'')+'</p>';
  const nameField=entry?.named?
    '<div class="form-group"><label><input type="checkbox" name="allowName" value="yes"> '+
      tr('Autoriser la révélation du nom','Allow the name to be revealed')+'</label>'+
      '<p class="hint">'+tr('Réservez cette option aux personnages capables de reconnaître cet individu. Il faut une identification à vue dans la spécialisation principale. Vérifiez aussi la date des événements avant l’envoi.',
        'Use this only if the character could recognise this individual. It requires identification by sight in the primary field. Check the date of any events before sending.')+'</p></div>':'';
  const packField=subject==='warg'?
    '<label class="merp-lore-field"><span>'+tr('Nombre de bêtes (facultatif)',
      'Pack size (optional)')+'</span>'+
    '<input name="packSize" type="number" min="2" max="99" step="1"></label>'+
    '<p class="hint">'+tr('Si un seul Ouargue se dissimule parmi les loups, indiquez le nombre total de bêtes, Ouargue compris. Pour deux loups et un Ouargue, saisissez 3. Dans les autres cas, laissez ce champ vide. Dans le noir, le nombre de bêtes reste secret.',
      'If a single Warg is hiding among wolves, enter the total number of beasts, including the Warg. For two wolves and one Warg, enter 3. Otherwise, leave this field blank. In darkness, the size of the pack remains a secret.')+'</p>':'';
  const form=await foundry.applications.api.DialogV2.input({
    window:{title:pilot?tr('Identifier une bête dans la meute',
      'Identify a beast in the pack'):tr('Identifier une créature','Identify a creature')},
    position:{width:580},
    render:onOfferRender,
    content:'<div class="merp-lore-setup"><p><strong>'+name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</strong> · '+
      context+'</p>'+fieldHint+
      '<label class="merp-lore-field merp-lore-mode"><span>'+tr('Résolution','Resolution')+'</span><select name="mode">'+
      '<option value="mixed">'+tr('Mixte · degré de savoir et observation',
      'Mixed · knowledge tier and observation')+'</option>'+
      '<option value="tiers">'+tr('Degrés de connaissance seulement · sans jet',
      'Knowledge tiers only · no roll')+'</option>'+
      '<option value="roll">'+tr('Observation seule (avec jet)',
      'Observation only (with a roll)')+'</option></select></label>'+
      '<label class="merp-lore-field"><span>'+tr('Visibilité','Visibility')+'</span><select name="visibility">'+
      '<option value="clear">'+tr('Normale','Clear')+'</option><option value="obscured">'+
      (pilot?tr('Nuit noire · indices sonores','Pitch dark · sound clues'):tr('Nuit noire · indices non visuels','Pitch dark · non-visual clues'))+'</option></select></label>'+
      packField+nameField+
      '<label class="merp-lore-field" data-lore-modifier><span>'+tr('Modificateur(s)','Modifier(s)')+
      '</span><input name="modifier" type="number" step="1" value="0"></label>'+
      '<div class="merp-lore-help" aria-live="polite">'+
      '<p class="hint" data-lore-hint="tiers" hidden>'+tr('Sans jet. Le personnage se fie à ses connaissances. Aucun dé n’est lancé et aucun modificateur ne s’applique.',
      'No roll. The character relies on what they already know. No dice are rolled and no modifiers apply.')+'</p>'+
      '<p class="hint" data-lore-hint="roll" hidden>'+tr('Observation seule. Seul le résultat du jet détermine ce que le personnage perçoit et reconnaît. Même un Sage doit réussir son jet.',
      'Observation only. The roll alone determines what the character perceives and recognises. Even a Sage must succeed on the roll.')+'</p>'+
      '<p class="hint" data-lore-hint="sight">'+tr('En mode mixte ou sans jet, un personnage qui a atteint le degré de Sage dans la spécialisation appropriée reconnaît la créature à vue.',
      'In mixed mode or without a roll, a character who has reached the Sage tier in the relevant specialisation recognises the creature on sight.')+'</p>'+
      '<p class="hint" data-lore-hint="darkness">'+tr('Dans le noir, même un Sage doit obtenir au moins un succès pour identifier la créature. Le Meneur décide si les circonstances justifient un malus et en fixe la valeur.',
      'In pitch darkness, even a Sage needs at least a Success to identify the creature. The GM decides whether the circumstances warrant a penalty and, if so, how large it should be.')+'</p>'+
      '<p class="hint" data-lore-hint="impossible">'+tr('Si vous choisissez de jouer sans jet dans le noir, le personnage conserve ses connaissances, mais il lui est impossible d’identifier la créature. Aucun modificateur n’est alors demandé.',
      'If you choose to play without a roll in pitch darkness, the character retains their knowledge but cannot identify the creature. No modifier is requested.')+'</p></div>'+
      '<button type="button" class="merp-lore-guide" data-lore-guide><i class="fa-solid fa-book-open" aria-hidden="true"></i> '+
      tr('Les tests de compétences','Skill Checks')+'</button></div>',
    ok:{label:tr('Proposer au groupe','Offer to the group')},rejectClose:false
  });
  if(!form)return null;
  const read=k=>typeof form.get==='function'?form.get(k):form[k];
  const mode=read('mode'),visibility=read('visibility'),modifier=mode==='tiers'?0:Number(read('modifier'));
  const packSize=subject==='warg'?Number(read('packSize')??0):0;
  const allowName=entry?.named===true&&[true,'yes','on','true'].includes(read('allowName'));
  if(!validPackSize(packSize))
    throw Error(tr('Saisissez un nombre entier de 2 à 99 ou laissez le champ vide.','Enter a whole number from 2 to 99 or leave the field blank.'));
  if(!['mixed','tiers','roll'].includes(mode)||!['clear','obscured'].includes(visibility)||!Number.isSafeInteger(modifier))
    throw Error(tr('Paramètres de demande invalides.','Invalid request parameters.'));
  return {sourceActorUuid:sourceUuid(subject),creatureKey:subject,species:{mode,visibility,modifier,packSize,allowName}};
}
export function offerInstructions(config){
  if(!config)return '';
  return config.mode==='tiers'?tr('Choisissez votre personnage et la spécialisation que vous souhaitez utiliser. Le Meneur vous indiquera ce que votre personnage sait déjà.',
    'Choose your character and the specialisation you wish to use. The GM will tell you what your character already knows.'):
    manualHint(configuredContentLanguage(),config.modifier);
}
