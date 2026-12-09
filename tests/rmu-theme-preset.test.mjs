import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerRmuTheme, THEMES } from "../scripts/merp-rmu/rmu-theme-preset.js";

test("both palettes register independently of the MERP world layout setting; user theme is never written", () => {
  const priorHooks=globalThis.Hooks, priorGame=globalThis.game;
  try {
    for (const enabled of [false,true]) {
      const callbacks=new Map(), presets=[];
      const currentTheme="theme-spell-law";
      globalThis.Hooks={once:(event,fn)=>callbacks.set(event,fn)};
      globalThis.game={system:{id:"rmu"},settings:{
        get:(module,key)=>module==="merp-ui"&&key==="themeEnabled"?enabled:currentTheme,
        set:()=>{throw Error("must never write a user theme");},
        register:()=>{throw Error("obsolete default flag must not be registered");}
      }};
      registerRmuTheme();
      callbacks.get("rmu.registerThemes")((id,options)=>presets.push({id,...options}));
      assert.deepEqual(presets,THEMES);
      assert.equal(game.settings.get("rmu","themePreset"),currentTheme);
    }
  } finally {globalThis.Hooks=priorHooks;globalThis.game=priorGame;}
});
test("main module no longer installs the automatic theme or its one-time setting",()=>{
  const main=readFileSync(new URL("../scripts/merp-ui.js",import.meta.url),"utf8");
  assert.doesNotMatch(main,/defaultRmuTheme|registerRmuThemeSettings/);
  assert.match(main,/registerRmuTheme\(\)/);
});
