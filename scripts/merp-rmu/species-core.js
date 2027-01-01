// The same resolver drives the private Foundry card and the offline examples.
// RMU owns rank counting, the roll and all modifiers. Only its final decision
// reaches this function. Never subtract the circumstance modifier here.
export const speciesTiers = ['Untrained', 'Novice', 'Student', 'Scholar', 'Expert', 'Sage'];
export function speciesTier(ranks) {
  if (!Number.isFinite(ranks) || ranks < 0) throw Error('Invalid RMU Lore ranks');
  return Math.min(5, Math.ceil(Math.floor(ranks) / 5));
}

export function validPackSize(size) {
  return size === 0 || (Number.isInteger(size) && size >= 2 && size <= 99);
}

function wargCount(packSize, lang) {
  const wolves = packSize - 1;
  if (lang === 'fr') {
    const count = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix'][wolves] ?? wolves;
    return 'Vous rectifiez mentalement votre décompte. ' + count + (wolves === 1 ? ' loup' : ' loups') + ' et un Ouargue.';
  }
  const count = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][wolves] ?? wolves;
  return 'You revise your count. ' + count + (wolves === 1 ? ' wolf' : ' wolves') + ' and one Warg.';
}

export function resolveSpecies({catalogs, subject, specialty, ranks, outcome,
  visibility='clear', mode='mixed', lang='fr', packSize=0}) {
  const limits = {absoluteFailure:0, failure:0, partialSuccess:1, success:2, absoluteSuccess:3};
  if (!['wolf','warg'].includes(subject) || !['wolves','wargs','general','other'].includes(specialty)
      || !['fr','en'].includes(lang) || !['clear','obscured'].includes(visibility) || !validPackSize(packSize)
      || !['mixed','tiers','roll'].includes(mode) || (mode !== 'tiers' && (typeof outcome !== 'string' || !Object.hasOwn(limits,outcome)))) {
    throw Error('Invalid species Lore request');
  }
  const tier = speciesTier(ranks);
  const scene = catalogs[subject];
  const field = {wolves:'wolf',wargs:'warg'}[specialty];
  const sage = Boolean(field) && mode !== 'roll' && tier === 5;
  const rolled = mode !== 'tiers' && specialty !== 'other';
  const depth = rolled ? limits[outcome] : 0;
  // A wolf specialist recalls wolf lore, even when the concealed subject is a Warg.
  const learned = field && mode !== 'roll' ? catalogs[field].knowledge.slice(0,tier) : [];
  const identified = (sage && visibility === 'clear') || depth >= (field ? 2 : 3);
  const clues = (visibility === 'obscured' ? scene.obscured : scene.observations).slice(0,depth);
  // The GM's count includes the one Warg. Keep the original fragment ID and
  // never disclose the number when recognition is by sound alone.
  const identification = identified && subject === 'warg' && visibility === 'clear' && packSize > 0
    ? { ...scene.identification, [lang]: wargCount(packSize, lang) } : scene.identification;
  const observations = identified ? [...clues,identification] : clues;
  // A false impression concerns intent only. It is never transmitted automatically.
  const needsReview = rolled && outcome === 'absoluteFailure' && !sage;
  const base = [...learned,...observations];
  const join = parts => parts.map(p=>p[lang]).join('\n\n');
  const safeText = join(base) || scene.failure[lang];
  return {tier, identified, needsReview, safeText,
    text: needsReview ? join([...base,scene.error]) : safeText,
    knownKeys:learned.map(p=>p.id), observedKeys:observations.map(p=>p.id)};
}
