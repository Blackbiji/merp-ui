/** Native RMU 1.5.16 coin registry. Based on Bob's contribution (PR #34).
 * No implicit campaign changes: the GM selects and saves the MERP tab.
 * Register at startup; older RMU versions simply never emit this hook.
 */
export const MERP_COIN_SYSTEM_ID = "merp-ui-coins";
const coins = [
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.Bjop5DcjJ8Jy6wxM",
    "label": "MERPUI.Coins.Mithril"
  },
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.jrATP5Dz0ft5g96a",
    "label": "MERPUI.Coins.Gold"
  },
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.XMuqFC4BrGixewxs",
    "label": "MERPUI.Coins.Silver"
  },
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.DKOpvWC1OOnysrSs",
    "label": "MERPUI.Coins.Bronze"
  },
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.emcL7Ldvvwz3XEIc",
    "label": "MERPUI.Coins.Copper"
  },
  {
    "uuid": "Compendium.merp-ui.merp-rmu-coins.Item.UyZp5WuJKHYThL4v",
    "label": "MERPUI.Coins.Tin"
  }
];
export function registerMerpCoinSystem(register) {
  return register(MERP_COIN_SYSTEM_ID, {
    label: "MERPUI.Coins.System",
    coins: coins.map(coin => ({...coin}))
  });
}
