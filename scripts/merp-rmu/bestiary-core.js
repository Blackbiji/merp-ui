import { speciesTier } from './species-core.js';
import { loreIndex, fieldLabels } from './bestiary-index.js';

// The selected, owned RMU skill is authoritative. Match its technical key or
// a localised display value, never a partial match (e.g. Wolves vs Werewolves).
function normalField(value) {
  return String(value ?? '').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/^(creature lore|savoir en creatures|connaissance des (?:betes|creatures))\s*[:/—-]\s*/,'')
    .replace(/\s*\((?:specialisation merp-ui|merp-ui specialization|merp\/ice)\)$/,'')
    .replace(/\s*[-–—]\s*general$/,'').replace(/’/g,"'");
}

const fieldAliases = new Map([
  ['apsanakuni (meat-eaters)','Meat-Eaters'],['apsanakuni (carnivores)','Meat-Eaters'],
  ['lassanakuni (leaf-eaters)','Leaf-Eaters'],['lassanakuni (mangeurs de feuilles)','Leaf-Eaters'],
  ['etres morts-vivants','Undead Beings'],['wolf','Wolves'],['loup','Wolves']
]);
for (const [key, names] of Object.entries(fieldLabels)) {
  for (const name of [key,...names]) fieldAliases.set(normalField(name),key);
}
export function bestiaryField(subject,value) {
  const entry=loreIndex[subject];
  const field=fieldAliases.get(normalField(value));
  return field && (field===entry.primary || entry.related.includes(field)) ? field : null;
}

// Two individuals have no separate species entry in the encyclopaedia.
// Keep their identities and biographies under the same GM control as the rest.
const unnamedForms = {
  'bearers-sleeping-root':['Vous reconnaissez une racine animée, capable de se mouvoir loin de son arbre.',
    'You recognise an animate root capable of moving far from its tree.'],
  ungoliant:['Vous reconnaissez une puissance démoniaque qui a pris la forme d’une araignée.',
    'You recognise a demonic power in the shape of a spider.']
};

export function resolveBestiary({catalogs,subject,specialty,ranks,outcome,
  visibility='clear',mode='mixed',lang='fr',allowName=false}) {
  const depths={absoluteFailure:0,failure:0,partialSuccess:1,success:2,absoluteSuccess:3};
  if(!Object.hasOwn(loreIndex,subject) || !['fr','en'].includes(lang) ||
    !['clear','obscured'].includes(visibility) || !['mixed','roll','tiers'].includes(mode) ||
    (mode!=='tiers' && (typeof outcome!=='string' || !Object.hasOwn(depths,outcome)))) {
    throw Error('Invalid bestiary Lore request');
  }
  const entry=loreIndex[subject], tier=speciesTier(ranks), loc=lang==='fr'?0:1;
  const field=bestiaryField(subject,specialty), direct=field===entry.primary;
  const sage=direct && mode!=='roll' && tier===5;
  const depth=field && mode!=='tiers' ? depths[outcome] : 0;
  const identified=(sage && visibility==='clear') || depth>=(direct?2:3);
  const named=entry.named && allowName===true && direct && identified && visibility==='clear';
  const facts=field ? catalogs.fields[field] : [];
  const scene=catalogs.scenes[subject];
  const knownKeys=[],observedKeys=[],parts=[];
  const add=(dest,key,text)=>{
    if(typeof text!=='string'||!text.trim())throw Error('Missing bestiary Lore fragment: '+key);
    dest.push(key);
    parts.push(text);
  };
  if(field && mode!=='roll') {
    for(let i=0;i<tier;i++)add(knownKeys,field+'.k'+(i+1),facts[i][loc]);
  }
  if(depth>0) {
    const clue=visibility==='clear'?'v':'n';
    add(observedKeys,subject+'.'+clue,scene[clue][loc]);
  }
  if(identified) {
    // When the GM withholds a name use only the species' generic fact.
    // Never attempt to remove names from a biographical paragraph by regex.
    const recognised=entry.named && !named ? entry.parent : subject;
    if(recognised) {
      const match=catalogs.scenes[recognised];
      add(observedKeys,recognised+'.id',match.id[loc]);
      if(depth===3)add(observedKeys,recognised+'.f',match.f[loc]);
    } else add(observedKeys,'anonymous.id',unnamedForms[subject][loc]);
  }
  const needsReview=Boolean(field && mode!=='tiers' && outcome==='absoluteFailure' && !sage);
  const falseLead=needsReview ? facts[5][loc] : '';
  const safeText=parts.join('\n\n') || (lang==='fr'
    ? 'Vous manquez encore d’indices pour vous prononcer.' : 'You have too little to go on to be sure.');
  return {tier,identified,named,needsReview,falseLead,safeText,
    text:needsReview?[...parts,falseLead].join('\n\n'):safeText,knownKeys,observedKeys};
}
