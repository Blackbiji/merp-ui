/** Dice So Nice presets with the MERP-UI eye on the highest face of each die
 * (the 0 of the d10, the 00 of the d100), in light ink for dark dice and dark
 * ink for light ones. Players pick them in 3D Dice Settings; one whose dice are
 * still Standard, or RMU's Iron Crown, is given the eye once (offerMerpDice).
 * Without Dice So Nice the hook never fires.
 */
const MODULE_ID = "merp-ui";
const OFFERED = "eyeDiceDefaultOffered";
const DICE_SO_NICE = "dice-so-nice";
const STANDARD = "standard";
// The dice the eye replaces: Dice So Nice's own, and those RMU gives in their place.
const DEFAULTS = new Set([STANDARD, "iron-crown-white", "iron-crown-black"]);
const ART = "modules/merp-ui/assets/dice";
const GROUP = "MERPUI.Dice.Group";

const LIGHT_EYE = { id: "merp-ui-eye-light", name: "MERPUI.Dice.EyeLight", ink: "light" };
const DARK_EYE = { id: "merp-ui-eye-dark", name: "MERPUI.Dice.EyeDark", ink: "dark" };
const PRESETS = [LIGHT_EYE, DARK_EYE];

const upTo = (count, step = 1) => Array.from({ length: count }, (_, i) => `${(i + 1) * step}`);

// The numbered faces; the eye is each die's last, its highest. `art` names the
// image fitted to that face. Images must stay 256x256: Dice So Nice sizes the
// d4's corner labels by their pixel width.
const DICE = {
  d4: { numbers: upTo(3), art: "d4" },
  d6: { numbers: upTo(5), art: "d6" },
  d8: { numbers: upTo(7), art: "d8" },
  d10: { numbers: upTo(9), art: "d10" },
  d12: { numbers: upTo(11), art: "d12" },
  d20: { numbers: upTo(19), art: "d20" },
  d100: { numbers: upTo(9, 10), art: "d10" }
};

export function registerMerpDice(dice3d) {
  const group = game.i18n.localize(GROUP);
  for (const { id, name, ink } of PRESETS) {
    dice3d.addSystem({ id, name: game.i18n.localize(name), group }, "default");
    for (const [type, { numbers, art }] of Object.entries(DICE)) {
      // Dice So Nice engraves the numbers itself; only the eye needs maps.
      const unmapped = numbers.map(() => "");
      dice3d.addDicePreset({
        type,
        system: id,
        labels: [...numbers, `${ART}/eye-${ink}-${art}.webp`],
        bumpMaps: [...unmapped, `${ART}/eye-${ink}-bump-${art}.webp`],
        emissiveMaps: [...unmapped, `${ART}/eye-${ink}-emissive-${art}.webp`]
      });
    }
  }
}

/** The eye that shows best on the user's dice: a theme's color, the one picked, or the user's own. */
function presetFor(dice3d, global) {
  const { COLORSETS, Utils } = dice3d.exports;
  // "custom" stands for the color picked; a theme of several colors goes by its first.
  const theme = global?.colorset === "custom" ? null : [COLORSETS[global?.colorset]?.background].flat()[0];
  const color = theme?.startsWith("#") ? theme : (global?.diceColor || game.user.color.toString());
  // contrastOf gives white for a dark color, black for a light one.
  return Utils.contrastOf(color) === "#FFFFFF" ? LIGHT_EYE : DARK_EYE;
}

/** Gives this user the eye when their dice are a default, their colors kept.
 * Looked at once per user, whatever it finds, so a later return to those dice stands.
 */
export async function offerMerpDice(dice3d) {
  if (game.settings.get(MODULE_ID, OFFERED)) return;
  const global = game.user.getFlag(DICE_SO_NICE, "appearance")?.global;
  const current = global?.system ?? dice3d.getRole?.("basic")?.defaults?.global?.system ?? STANDARD;
  if (DEFAULTS.has(current)) {
    await game.user.setFlag(DICE_SO_NICE, "appearance", { global: { system: presetFor(dice3d, global).id } });
  }
  await game.settings.set(MODULE_ID, OFFERED, true);
}

/** Call during init: RMU's own hooks are then already registered, so when RMU
 * offers its Iron Crown to the same Standard dice, the eye is set last and wins.
 */
export function registerMerpDiceHooks() {
  game.settings.register(MODULE_ID, OFFERED, {
    name: "Eye dice offered", // hidden, so not translated
    scope: "user", config: false, type: Boolean, default: false
  });
  Hooks.once("diceSoNiceReady", (dice3d) => {
    registerMerpDice(dice3d);
    offerMerpDice(dice3d).catch((error) => console.error("merp-ui | Eye dice could not be set", error));
  });
}
