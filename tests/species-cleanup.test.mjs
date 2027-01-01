import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Exercise the real GM review without adding a public entry point to Foundry.
globalThis.Hooks = { on() {}, once() {} };
const loader = registerHooks({ load(url, context, next) {
  if (!url.endsWith('/creature-lore.js')) return next(url, context);
  return { format: 'module', shortCircuit: true,
    source: readFileSync(new URL(url), 'utf8') + '\nexport { gmReview };' };
}});
const { gmReview } = await import('../scripts/merp-rmu/creature-lore.js');
loader.deregister();

function regionRequest() {
  const gm = { id: 'gm', isGM: true, active: true };
  const player = { id: 'player' };
  const item = { id: 'skill', type: 'skill', name: 'Region Lore', system: { specialization: 'Gondor' } };
  const actor = { id: 'hero', name: 'Folco', items: new Map([[item.id, item]]),
    testUserPermission: (user, level) => user === player && level === 'OWNER' };
  const results = Array.from({ length: 32 }, (_, i) => ({ flags: { 'merp-ui': { creatureLoreEntry: {
    loreKey: 'region', regionKey: 'region-' + i, regionLabel: i ? 'Region ' + i : 'Gondor',
    outcome: 'success', localizations: { en: { text: 'Account ' + i, gmNote: 'Private note' } }
  } } } }));
  const table = { results, flags: { 'merp-ui': { creatureLoreTable: { creatureKey: 'wolf', loreKey: 'all' } } } };
  const card = (kind, author, fields = {}) => ({ id: kind, author: author.id, flags: { 'merp-ui': {
    creatureLoreChat: { kind, requestId: '0123456789abcdef', loreKey: 'region', ...fields }
  } } });
  const native = { id: 'native', author: player.id, blind: true, whisper: [gm.id], content: 'Success' };
  const complete = card('player-roll-complete', player, { playerRequestId: 'player-request',
    nativeMessageIds: [native.id], suggestedOutcome: 'success' });
  const contents = [native, complete, card('public-offer', gm),
    card('private-reference', gm, { creatureKey: 'wolf', sourceActorUuid: 'Actor.wolf' }),
    card('player-request', player, { actorId: actor.id, skillItemId: item.id, specialization: 'Gondor' })];
  const reads = { native: 0, table: 0 };
  const drafts = [];
  globalThis.game = {
    user: gm, users: Object.assign([gm, player], { get(id) { return this.find(u => u.id === id); } }),
    actors: new Map([[actor.id, actor]]), settings: { get: () => 'en' },
    messages: { contents, get(id) { if (id === native.id) reads.native++; return contents.find(m => m.id === id); } },
    packs: { get: () => ({ documentName: 'RollTable', async getDocument() { reads.table++; return table; } }) }
  };
  globalThis.fromUuid = async () => ({ name: 'Wolf', type: 'Creature',
    flags: { 'merp-ui': { creatureLore: { key: 'wolf', lore: { region: true } } } } });
  globalThis.ChatMessage = { create: async data => { drafts.push(data); return data; } };
  return { native, results, reads, drafts, review: () => gmReview(complete, { automatic: true }) };
}

test('Region review reads one native card and one table, and keeps the selected draft private', async () => {
  const { results, reads, drafts, review } = regionRequest();
  const failure = structuredClone(results[0]);
  failure.flags['merp-ui'].creatureLoreEntry.outcome = 'failure';
  results.push(failure);
  assert.equal(await review(), true);
  assert.deepEqual(reads, { native: 1, table: 1 });
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].blind, true);
  assert.deepEqual(drafts[0].whisper, ['gm']);
  assert.equal(drafts[0].flags['merp-ui'].creatureLoreChat.draft, 'Account 0');
});

test('Region review rejects a leaked roll, conflicting outcome or duplicate table result', async () => {
  const { native, results, reads, drafts, review } = regionRequest();
  native.whisper.push('player');
  assert.equal(await review(), false);
  native.whisper.pop();
  native.content = 'Failure';
  assert.equal(await review(), false);
  assert.equal(reads.table, 0);
  native.content = 'Success';
  results.push(structuredClone(results[0]));
  assert.equal(await review(), false);
  assert.equal(drafts.length, 0);
});
