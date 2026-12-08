/**
 * MERP-UI's RMU themes (styles/merp-rmu-theme.css), registered through RMU's rmu.registerThemes hook.
 * The first time a user loads with the MERP UI theme enabled, their RMU theme is set to the
 * first of THEMES, once; from then on each user picks a theme in RMU's theme dialog, where MERP-UI's are listed.
 */
const MODULE_ID = "merp-ui";
const DEFAULTED_SETTING = "rmuThemeDefaulted";

/** Each theme: its id and its name in RMU's theme dialog. The first is the one users start on. */
export const THEMES = [
  { id: "merp", label: "MERPUI.Theme.Merp" },
  { id: "merp-nazgul", label: "MERPUI.Theme.Nazgul" },
  { id: "merp-rivendell", label: "MERPUI.Theme.Rivendell" },
];

/** RMU's register function, kept so the themes can be registered when the MERP UI theme is turned on later. */
let registerWithRmu = null;
let registered = false;

export function registerRmuTheme() {
  Hooks.once("rmu.registerThemes", (register) => {
    registerWithRmu = register;
    registerIfEnabled();
  });
  Hooks.on("updateSetting", (setting) => {
    if (setting?.key !== `${MODULE_ID}.themeEnabled`) return;
    registerIfEnabled();
    defaultRmuTheme();
  });
}

function registerIfEnabled() {
  if (registered || !registerWithRmu || !themeEnabled()) return;
  for (const theme of THEMES) {
    registerWithRmu(theme.id, { label: theme.label });
  }
  registered = true;
}

export function registerRmuThemeSettings() {
  game.settings.register(MODULE_ID, DEFAULTED_SETTING, {
    name: "MERP-UI's first theme given to the user once",
    scope: "user",
    config: false,
    type: Boolean,
    default: false
  });
}

/**
 * @param {{isRmu: boolean, themeEnabled: boolean, defaulted: boolean}} state
 * @returns {string|null} the RMU theme preset to give the user, or null to leave theirs
 */
export function firstThemePreset({ isRmu, themeEnabled, defaulted }) {
  if (!isRmu || !themeEnabled || defaulted) {
    return null;
  }
  return `theme-${THEMES[0].id}`;
}

function themeEnabled() {
  return game.settings.get(MODULE_ID, "themeEnabled");
}

export async function defaultRmuTheme() {
  const preset = firstThemePreset({
    isRmu: game.system?.id === "rmu",
    themeEnabled: themeEnabled(),
    defaulted: game.settings.get(MODULE_ID, DEFAULTED_SETTING)
  });
  if (!preset) return;
  try {
    await game.settings.set("rmu", "themePreset", preset);
    await game.settings.set(MODULE_ID, DEFAULTED_SETTING, true);
  } catch (error) {
    console.error(`${MODULE_ID} | RMU theme`, error);
  }
}
