import test from "node:test";
import assert from "node:assert/strict";
import { applyInitialFilter, decoratePickerGroups } from "../scripts/merp-rmu/creation-picker-groups.js";

test("the initial picker filter waits for its chip and respects later player choices", t => {
  const app = {}, applied = new WeakSet(), frames = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  t.after(() => { delete globalThis.requestAnimationFrame; });
  let chip, clicks = 0;
  const root = { isConnected: true, querySelector: () => chip };
  const render = () => applyInitialFilter(app, root, "other", applied);
  render();
  assert.equal(frames.length, 0);
  chip = { classList: { contains: () => false }, click: () => clicks++ };
  render();
  render();
  assert.equal(frames.length, 1);
  frames.shift()();
  render();
  assert.equal(frames.length, 0);
  assert.equal(clicks, 1);
});

test("race and culture headings survive rerenders and follow the first visible native row", () => {
  const nodes = [];
  function element(uuid) {
    return {
      dataset: {uuid}, classList: {contains: css => css === "heading" && !uuid},
      get previousElementSibling() { return nodes[nodes.indexOf(this) - 1] ?? null; },
      get nextElementSibling() { return nodes[nodes.indexOf(this) + 1] ?? null; },
      before(el) { nodes.splice(nodes.indexOf(this), 0, el); },
      remove() { nodes.splice(nodes.indexOf(this), 1); },
      setAttribute(key, value) { this[key] = value; }
    };
  }
  const first = element("a"), second = element("b");
  nodes.push(first, second);
  const list = {
    ownerDocument: {createElement: () => element()},
    querySelectorAll: selector => nodes.filter(el => selector.includes("[data-uuid]") === !!el.dataset.uuid)
  };
  let active = true;
  const root = { querySelector: selector => selector === ".rmu-spec-skill-list" ? list : active };
  const groups = new Map([["a", "common"], ["b", "common"]]);
  const render = common => decoratePickerGroups(root, {filter: "other", headingClass: "heading", groups, labels: {common}});
  render("Common");
  const heading = nodes[0];
  assert.equal(heading.role, "heading");
  render("Communes");
  assert.equal(heading.textContent, "Communes");
  assert.deepEqual(nodes, [heading, first, second]);
  nodes.unshift(nodes.pop());
  render("Communes");
  assert.equal(nodes.length, 3);
  assert.equal(nodes[0].role, "heading");
  assert.ok(!nodes.includes(heading));
  active = false;
  render("Common");
  assert.deepEqual(nodes.map(el => el.dataset.uuid), ["b", "a"]);
});

test("actor skill tooltips retain native file priority and raw specializations across renders", async t => {
  const originalFetch = globalThis.fetch;
  globalThis.Hooks = {once() {}, on() {}};
  t.after(() => { globalThis.fetch = originalFetch; delete globalThis.Hooks; });
  const Skills = {
    Earlier: { Name: "Piloting", Description: "First match" },
    Piloting: { Name: "Piloting", Description: "Second match" }
  };
  globalThis.fetch = async path => ({
    ok: true, json: async () => path.startsWith("systems/") ? {RMU: {Skills}} : {}
  });
  const { localizeActorSkillRows } = await import("../scripts/merp-rmu/actor-skill-display.js");
  const ownerDocument = {createElement: () => ({
    children: [], append(el) { this.children.push(el); },
    get outerHTML() { return this.textContent ?? this.children.map(el => el.outerHTML).join(" "); }
  })};
  const cell = nodeValue => ({
    childNodes: [{nodeType: 3, nodeValue}], dataset: {}, ownerDocument,
    getAttribute: () => null, querySelector: () => null, classList: {contains: () => true}
  });
  const name = cell("Piloting"), spec = cell("Chariot");
  const dataset = Object.freeze({rmuSkillName: "Piloting", rmuSkillSpecialization: "Wagon"});
  const row = {dataset, cells: {2: name, 4: spec}, matches: () => false};
  const root = {querySelectorAll: selector => selector.includes("skill-name") ? [row] : []};
  for (const [locale, expected] of [["en", "Wagon"], ["fr", "Chariot"], ["en", "Wagon"]]) {
    await localizeActorSkillRows(root, locale);
    assert.match(name.dataset.tooltip, /First match/);
    assert.equal(spec.childNodes[0].nodeValue, expected);
  }
});
