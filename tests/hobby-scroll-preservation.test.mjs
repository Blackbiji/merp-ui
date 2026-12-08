import { test } from "node:test";
import assert from "node:assert/strict";
import { captureHobbyScroll, restoreHobbyScroll } from "../scripts/merp-rmu/hobby-scroll-preservation.js";

function fixture({ outerTop = 0, listTop = 0, outerHeight = 1000, listHeight = 300 } = {}) {
  const root = { tagName: "FORM", clientHeight: 400, scrollHeight: 400, scrollTop: 0 };
  const outer = { tagName: "DIV", clientHeight: 400, scrollHeight: outerHeight, scrollTop: outerTop, parentElement: root };
  const slot = { tagName: "SECTION", clientHeight: 200, scrollHeight: 200, scrollTop: 0, parentElement: outer };
  const list = { tagName: "DIV", clientHeight: 100, scrollHeight: listHeight, scrollTop: listTop };
  root.contains = node => [root, outer, slot, list].includes(node);
  slot.querySelector = () => list;
  return { root, outer, slot, list };
}
const style = () => ({ overflowY: "auto" });
test("Hobby changes restore both independent scroll positions on replacement DOM", () => {
  const old = fixture({ outerTop: 420, listTop: 80 });
  const snapshot = captureHobbyScroll(old.slot, old.root, style);
  const next = fixture();
  restoreHobbyScroll(next.slot, next.root, snapshot);
  assert.equal(next.outer.scrollTop, 420);
  assert.equal(next.list.scrollTop, 80);
});
test("removing ranks clamps scroll to the new content limits", () => {
  const old = fixture({ outerTop: 420, listTop: 80 });
  const snapshot = captureHobbyScroll(old.slot, old.root, style);
  const next = fixture({ outerHeight: 500, listHeight: 100 });
  restoreHobbyScroll(next.slot, next.root, snapshot);
  assert.equal(next.outer.scrollTop, 100);
  assert.equal(next.list.scrollTop, 0);
});
test("a previous position at zero remains zero", () => {
  const old = fixture();
  const next = fixture({ outerTop: 200, listTop: 40 });
  restoreHobbyScroll(next.slot, next.root, captureHobbyScroll(old.slot, old.root, style));
  assert.equal(next.outer.scrollTop, 0);
  assert.equal(next.list.scrollTop, 0);
});
