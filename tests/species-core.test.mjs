import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveSpecies, speciesTier, speciesTiers } from '../scripts/merp-rmu/species-core.js';

const subjects = ['wolf', 'warg'];
const languages = ['fr', 'en'];
const catalogs = Object.fromEntries(subjects.map(key => [
  key, JSON.parse(readFileSync(new URL('../editorial/lore/' + key + '.json', import.meta.url), 'utf8'))
]));
const byId = new Map();
for (const scene of Object.values(catalogs)) {
  for (const part of [...scene.knowledge, ...scene.observations, ...scene.obscured,
    scene.identification, scene.error, scene.failure]) {
    byId.set(part.id, part);
  }
}

test('Both private catalogues have distinct bilingual fragments and anonymous scene clues', () => {
  assert.equal(byId.size, 28);
  const speciesName = /\b(?:wolf|wolves|wargs?|loups?|louves?|ouargues?)\b/iu;
  for (const subject of subjects) {
    const scene = catalogs[subject];
    assert.equal(scene.subject, subject);
    for (const [group, prefix, count] of [
      ['knowledge', 'k', 5], ['observations', 'o', 3], ['obscured', 'n', 3]
    ]) {
      assert.deepEqual(scene[group].map(p => p.id),
        Array.from({ length: count }, (_, i) => subject + '.' + prefix + (i + 1)));
    }
    assert.equal(scene.identification.id, subject + '.id');
    assert.equal(scene.failure.id, subject + '.failure');
    assert.equal(scene.error.id, subject + '.error');
    for (const lang of languages) {
      assert.match(scene.identification[lang], subject === 'wolf' ? /\b(?:loup|wolf)\b/iu : /\b(?:ouargue|warg)\b/iu);
      for (const clue of [...scene.observations, ...scene.obscured, scene.failure, scene.error]) {
        assert.doesNotMatch(clue[lang], speciesName, 'Clue names a creature before identification: ' + clue.id);
      }
    }
  }
  for (const [id, part] of byId) {
    assert.notEqual(part.fr, part.en, 'Untranslated fragment ' + id);
    for (const lang of languages) {
      assert.equal(typeof part[lang], 'string', id + '.' + lang);
      assert.ok(part[lang].trim().length > 0, id + '.' + lang);
      assert.doesNotMatch(part[lang], /@UUID|Compendium\.|merp-ui|<[^>]+>|\[\[|\{\{|\b(?:wolf|warg)\.(?:[kon]\d+|id|failure|error)\b/i,
        'Private metadata or markup in ' + id + '.' + lang);
    }
  }
  assert.equal(catalogs.wolf.failure.fr, catalogs.warg.failure.fr);
  assert.equal(catalogs.wolf.failure.en, catalogs.warg.failure.en);
});

test('Only complete ranks count and Sage begins at 21, with no further tiers', () => {
  assert.deepEqual(speciesTiers, ['Untrained', 'Novice', 'Student', 'Scholar', 'Expert', 'Sage']);
  for (const [tier, ranks] of [
    [0, [0, 0.99]], [1, [1, 5, 5.99]], [2, [6, 10, 10.99]],
    [3, [11, 15, 15.99]], [4, [16, 20, 20.99]], [5, [21, 25, 26, 200]]
  ]) {
    for (const rank of ranks) assert.equal(speciesTier(rank), tier, 'Ranks: ' + rank);
  }
});

const request = { catalogs, subject: 'warg', specialty: 'wolves', ranks: 6, outcome: 'success' };
test('Invalid requests do not silently resolve as a different species or outcome', () => {
  for (const ranks of [-1, -0.5, NaN, Infinity, -Infinity, '6', undefined, null, true]) {
    assert.throws(() => speciesTier(ranks));
    assert.throws(() => resolveSpecies({ ...request, ranks }));
  }
  for (const invalid of [
    { subject: 'wolves' }, { subject: '__proto__' }, { specialty: 'wolf' },
    { specialty: 'constructor' }, { visibility: 'dark' }, { mode: 'none' }, { lang: 'de' },
    { outcome: undefined }, { outcome: null }, { outcome: 'toString' }, { outcome: '__proto__' },
    { outcome: ['success'] }, { mode: 'roll', outcome: 'unknown' }
  ]) assert.throws(() => resolveSpecies({ ...request, ...invalid }));
});

test('Defaults are French, mixed and clear, while tiers mode works without an RMU roll', () => {
  assert.deepEqual(resolveSpecies(request),
    resolveSpecies({ ...request, mode: 'mixed', visibility: 'clear', lang: 'fr' }));
  const tiersOnly = { ...request, mode: 'tiers', outcome: undefined };
  assert.deepEqual(resolveSpecies(tiersOnly), resolveSpecies({ ...tiersOnly, outcome: 'absoluteFailure' }));
});

test('A hidden Warg and a wolf give the same safe message when the check yields no clue', () => {
  for (const lang of languages) for (const specialty of ['wolves', 'wargs', 'general', 'other']) {
    for (const outcome of ['failure', 'absoluteFailure']) for (const ranks of [0, 6, 21]) {
      const input = { catalogs, lang, specialty, outcome, ranks, visibility: 'obscured' };
      const wolf = resolveSpecies({ ...input, subject: 'wolf' });
      const warg = resolveSpecies({ ...input, subject: 'warg' });
      assert.equal(wolf.safeText, warg.safeText);
      assert.equal(wolf.identified || warg.identified, false);
    }
  }
});

test('An optional head count includes one Warg, preserves the fragment ID and handles singular wolves', () => {
  assert.deepEqual(resolveSpecies({ ...request, packSize: 0 }), resolveSpecies(request));
  for (const packSize of [1, -2, 3.5, 100, NaN, Infinity, null, true, '3']) {
    assert.throws(() => resolveSpecies({ ...request, packSize }));
  }
  for (const [packSize, fr, en] of [
    [2, 'Un loup', 'One wolf'], [3, 'Deux loups', 'Two wolves'],
    [7, 'Six loups', 'Six wolves'], [10, 'Neuf loups', 'Nine wolves'],
    [99, '98 loups', '98 wolves']
  ]) {
    for (const lang of languages) {
      const result = resolveSpecies({ ...request, lang, packSize });
      assert.equal(result.observedKeys.at(-1), 'warg.id');
      assert.equal(result.text, result.safeText);
      assert.equal(result.safeText.split('\n\n').at(-1), lang === 'fr'
        ? 'Vous rectifiez mentalement votre décompte. ' + fr + ' et un Ouargue.'
        : 'You revise your count. ' + en + ' and one Warg.');
    }
  }
});

test('Only the private Warg dialog requests a count and accepts a blank field', async t => {
  const { prepareSpeciesOffer } = await import('../scripts/merp-rmu/species-offer.js');
  for (const key of ['game', 'foundry']) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved);
      else delete globalThis[key];
    });
  }
  let content, form;
  const input = async options => { content = options.content; return form; };
  globalThis.game = { user: { isGM: true }, settings: { get: () => 'fr' } };
  globalThis.foundry = { applications: { api: { DialogV2: { input } } } };
  const offer = bestiaryKey => prepareSpeciesOffer({
    documentName: 'JournalEntry', flags: { 'merp-ui': { bestiaryKey } }
  });
  const defaults = { mode: 'mixed', modifier: 0, visibility: 'clear' };
  for (const packSize of [undefined, null, '', '3', 7]) {
    form = { ...defaults, packSize };
    const result = await offer('warg');
    assert.match(content, /<input [^>]*name="packSize"[^>]*min="2"[^>]*max="99"/);
    assert.doesNotMatch(content, /<input [^>]*name="packSize"[^>]*\brequired\b/);
    assert.deepEqual(result.species, { ...defaults, packSize: Number(packSize ?? 0), allowName: false });
    assert.ok(!Object.hasOwn(result, 'packSize'));
  }
  form = new Map(Object.entries({ ...defaults, packSize: '99' }));
  assert.equal((await offer('warg')).species.packSize, 99);
  assert.equal((await offer('grey-wolf')).species.packSize, 0);
  assert.doesNotMatch(content, /name="packSize"/);
  for (const packSize of ['1', '100', '2.5', 'invalid']) {
    form = { ...defaults, packSize };
    await assert.rejects(offer('warg'), /2.*99/);
  }
});

// One row per final RMU decision. Obscured conditions change the source of
// clues and remove automatic recognition, never the already resolved roll.
const outcomes = [
  ['absoluteFailure', 0, []],
  ['failure', 0, []],
  ['partialSuccess', 1, []],
  ['success', 2, ['wolves', 'wargs']],
  ['absoluteSuccess', 3, ['wolves', 'wargs', 'general']]
];
const specialties = { wolves: 'wolf', wargs: 'warg', general: null, other: null };
const rankByTier = [0, 1, 6, 11, 16, 21];

function checkResolution(input, field, tier, count, identifies) {
  const { subject, specialty, visibility, outcome, mode, lang } = input;
  const label = [subject, specialty, mode, tier, visibility, outcome, lang].join('/');
  const actual = resolveSpecies(input);
  const knowsField = field !== null && mode !== 'roll';
  const sage = knowsField && tier === 5;
  const usesRoll = mode !== 'tiers' && specialty !== 'other';
  const identified = (sage && visibility === 'clear') || (usesRoll && identifies.includes(specialty));
  const review = usesRoll && outcome === 'absoluteFailure' && !sage;
  const known = knowsField ? Array.from({ length: tier }, (_, i) => field + '.k' + (i + 1)) : [];
  const prefix = visibility === 'clear' ? '.o' : '.n';
  const observed = usesRoll ? Array.from({ length: count }, (_, i) => subject + prefix + (i + 1)) : [];
  if (identified) observed.push(subject + '.id');
  assert.equal(actual.tier, tier, label);
  assert.equal(actual.identified, identified, label);
  assert.equal(actual.needsReview, review, label);
  assert.deepEqual(actual.knownKeys, known, label);
  assert.deepEqual(actual.observedKeys, observed, label);

  // Check the exact authorised paragraphs, never a stored copy of their prose.
  // A false interpretation may enter the review draft only, never safeText.
  const parts = [...known, ...observed].map(id => byId.get(id)[lang]);
  const safe = parts.length ? parts.join('\n\n') : catalogs[subject].failure[lang];
  const draft = review ? [...parts, catalogs[subject].error[lang]].join('\n\n') : safe;
  assert.equal(actual.safeText, safe, label);
  assert.equal(actual.text, draft, label);
  assert.ok(!actual.safeText.includes(catalogs[subject].error[lang]), label);

  const counted = resolveSpecies({ ...input, packSize: 3 });
  if (subject !== 'warg' || !identified || visibility !== 'clear') {
    assert.deepEqual(counted, actual, 'The count must remain private: ' + label);
  } else {
    const ending = lang === 'fr' ? 'Vous rectifiez mentalement votre décompte. Deux loups et un Ouargue.'
      : 'You revise your count. Two wolves and one Warg.';
    const message = [...parts.slice(0, -1), ending].join('\n\n');
    assert.deepEqual(counted, { ...actual, safeText: message, text: message }, label);
  }
}

for (const mode of ['mixed', 'tiers', 'roll']) {
  for (const visibility of ['clear', 'obscured']) {
    test(mode + ' / ' + visibility + ' — both subjects, all specialties, tiers, outcomes and languages', () => {
      const before = structuredClone(catalogs);
      for (const subject of subjects) for (const [specialty, field] of Object.entries(specialties)) {
        for (const [tier, ranks] of rankByTier.entries()) for (const [outcome, count, identifies] of outcomes) {
          for (const lang of languages) {
            checkResolution({ catalogs, subject, specialty, ranks, outcome, mode, visibility, lang },
              field, tier, count, identifies);
          }
        }
      }
      assert.deepEqual(catalogs, before, 'Resolution must not rewrite editorial data');
    });
  }
}
