// A user's RMU theme is set to MERP once, the first time they load RMU with the MERP UI theme enabled;
// after that their own pick in RMU's theme dialog is left alone.
// node --test tests/rmu-theme-preset.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import * as RmuThemePreset from "../scripts/merp-rmu/rmu-theme-preset.js";

const first = { isRmu: true, themeEnabled: true, defaulted: false };

test("a user's first load gives them the MERP theme", () => {
  assert.equal(RmuThemePreset.firstThemePreset(first), "theme-merp");
});

test("a user already given MERP keeps their own pick", () => {
  assert.equal(RmuThemePreset.firstThemePreset({ ...first, defaulted: true }), null);
});

test("nothing is given with the MERP UI theme off or outside RMU", () => {
  assert.equal(RmuThemePreset.firstThemePreset({ ...first, themeEnabled: false }), null, "theme off");
  assert.equal(RmuThemePreset.firstThemePreset({ ...first, isRmu: false }), null, "another system");
});


test("Rivendell is registered without changing the existing default", () => {
  assert.deepEqual(RmuThemePreset.THEMES.map(t => t.id), ["merp", "merp-nazgul", "merp-rivendell"]);
  assert.equal(RmuThemePreset.firstThemePreset(first), "theme-merp");
});
