/**
 * MERP-UI palettes are opt-in RMU presets. Register independently of the
 * world typography/layout switch. Never change a user's RMU theme setting.
 */
export const THEMES = [
  { id: "merp", label: "MERPUI.Theme.Merp" },
  { id: "merp-nazgul", label: "MERPUI.Theme.Nazgul" },
];

export function registerRmuTheme() {
  Hooks.once("rmu.registerThemes", (register) => {
    for (const theme of THEMES) {
      register(theme.id, { label: theme.label });
    }
  });
}
