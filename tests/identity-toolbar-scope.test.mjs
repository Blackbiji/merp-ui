import test from "node:test";
import assert from "node:assert/strict";

const hooks = new Map();
// Load the actual production hook module without Foundry. Its style link is
// independent of this behavioral test.
globalThis.Hooks = { on: (name, callback) => hooks.set(name, callback) };
globalThis.document = { readyState: "loading", addEventListener() {} };
globalThis.game = { system: { id: "rmu" }, settings: { get: () => "fr" } };

const { getActorForIdentityToolbar } = await import("../scripts/merp-rmu/actor-identity-descriptions.js");

const actor = { documentName: "Actor", type: "character", id: "pc", items: [] };
const item = { documentName: "Item", type: "weapon", parent: actor };
const root = (...classes) => ({ matches: selectors => selectors.split(",").some(s => classes.includes(s.trim())) });
const actorRoot = root(".rmu-actor-sheet");
const itemRoot = root(".rmu-item-sheet", ".merp-ui-actor", "[data-document-name='Actor']");

test("an embedded V14 Item sheet is rejected even when app.actor is its character owner", () => {
  assert.equal(getActorForIdentityToolbar({ document: item, actor, item }, itemRoot), null);
  // A misleading theme class or native actor CSS cannot override the edited Item.
  assert.equal(getActorForIdentityToolbar({ document: item, actor }, actorRoot), null);
});
test("legacy Item sheets and Item-context applications are also rejected", () => {
  assert.equal(getActorForIdentityToolbar({ object: item, actor }, root()), null);
  assert.equal(getActorForIdentityToolbar({ item, actor }, actorRoot), null);
  assert.equal(getActorForIdentityToolbar({ actor }, itemRoot), null);
  assert.equal(getActorForIdentityToolbar({ actor, documentName: "Item" }, root()), null);
  assert.equal(getActorForIdentityToolbar({ actor }, root(".merp-ui-actor", "[data-document-name='Actor']")), null);
});
test("genuine character Actor sheets preserve the three reference buttons", () => {
  assert.equal(getActorForIdentityToolbar({ document: actor, actor }, actorRoot), actor);
  assert.equal(getActorForIdentityToolbar({ object: actor }, root(".actor-sheet")), actor);
  assert.equal(getActorForIdentityToolbar({ _actor: actor }, actorRoot), actor);
  const RMUCharacterSheet = class RMUCharacterSheet { document = actor; };
  assert.equal(getActorForIdentityToolbar(new RMUCharacterSheet(), root()), actor);
});
test("actor-related dialogs, creatures and journals are not character sheets", () => {
  assert.equal(getActorForIdentityToolbar({ document: actor, actor }, root()), null);
  assert.equal(getActorForIdentityToolbar({ document: { documentName: "JournalEntry" }, actor }, actorRoot), null);
  assert.equal(getActorForIdentityToolbar({ document: { ...actor, type: "creature" } }, actorRoot), null);
});

// Render-hook integration fixture. It models only the DOM operations used by
// the toolbar; no Item or Actor data is changed.
class Element {
  constructor(tag = "div", className = "") { this.tag = tag; this.className = className; this.children = []; this.parent = null; this.dataset = {}; }
  matches(selectors) {
    return selectors.split(",").some(raw => {
      const selector = raw.trim();
      if (selector.startsWith(".")) return this.className.split(/\s+/).includes(selector.slice(1));
      if (selector === "[data-merp-identity-type]") return Boolean(this.dataset.merpIdentityType);
      return this.tag === selector;
    });
  }
  closest(selectors) { return this.matches(selectors) ? this : this.parent?.closest(selectors) ?? null; }
  querySelectorAll(selectors) {
    return this.children.flatMap(child => [...(child.matches(selectors) ? [child] : []), ...child.querySelectorAll(selectors)]);
  }
  querySelector(selectors) { return this.querySelectorAll(selectors)[0] ?? null; }
  append(...children) { for (const child of children) this.insertBefore(child, null); }
  prepend(child) { this.insertBefore(child, this.children[0] ?? null); }
  insertBefore(child, reference) {
    if (child === reference) return;
    child.remove(); const index = reference ? this.children.indexOf(reference) : this.children.length;
    this.children.splice(index < 0 ? this.children.length : index, 0, child); child.parent = this;
  }
  remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
  setAttribute(name, value) { this[name] = value; }
  addEventListener() {}
  insertAdjacentElement(position, child) {
    const parent = this.parent;
    parent.insertBefore(child, position === "beforebegin" ? this : parent.children[parent.children.indexOf(this)+1] ?? null);
  }
}
globalThis.HTMLElement = Element;
globalThis.document.createElement = tag => new Element(tag);
function sheet(className) {
  const root = new Element("div", "application "+className);
  const content = new Element("div", "window-content");
  const header = new Element("div", "sheet-header");
  content.append(header); root.append(content);
  return root;
}
const selector = ".merp-ui-identity-reference-links";

test("actual render and embedded-item refresh hooks install only on the owning character sheet", async () => {
  const realActor = { ...actor, items: [{ type: "race" }] };
  const realItem = { ...item, parent: realActor };
  const actorWindow = sheet("rmu-actor-sheet");
  const itemWindow = sheet("rmu-item-sheet merp-ui-actor");
  const actorApp = { document: realActor, actor: realActor, element: actorWindow, rendered: true };
  const itemApp = { document: realItem, actor: realActor, item: realItem, element: itemWindow };
  realActor.sheet = actorApp;
  globalThis.ui = { windows: { 1: actorApp, 2: itemApp } };
  const render = hooks.get("renderApplicationV2");
  render(actorApp, actorWindow); render(itemApp, itemWindow);
  assert.equal(actorWindow.querySelectorAll(selector).length, 1);
  assert.equal(itemWindow.querySelector(selector), null);
  assert.deepEqual(actorWindow.querySelector(selector).children.map(c=>c.dataset.merpIdentityType), ["race"]);
  const culture = { type: "culture", parent: realActor };
  const profession = { type: "profession", parent: realActor };
  realActor.items.push(culture, profession);
  hooks.get("createItem")(culture);
  await Promise.resolve();
  render(actorApp, actorWindow);
  render(itemApp, itemWindow);
  assert.equal(actorWindow.querySelectorAll(selector).length, 1);
  assert.deepEqual(actorWindow.querySelector(selector).children.map(c=>c.dataset.merpIdentityType), ["race","culture","profession"]);
  assert.equal(itemWindow.querySelector(selector), null);
  realActor.items = [];
  hooks.get("deleteItem")(culture);
  await Promise.resolve();
  assert.equal(actorWindow.querySelector(selector), null);
  assert.equal(itemWindow.querySelector(selector), null);
});
