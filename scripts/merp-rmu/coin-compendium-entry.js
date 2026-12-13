import { queueCompendiumMaintenance } from "./compendium-content.js";
import { configuredContentLanguage } from "./localization.js";
import { registerCoinLocalizationHooks } from "./coin-compendium-localization.js";

registerCoinLocalizationHooks({
  hooks: Hooks,
  getGame: () => game,
  getLanguage: configuredContentLanguage,
  queue: queueCompendiumMaintenance,
  report(result, pack) {
    if (result.missing.length || result.mismatched.length) {
      console.warn("merp-ui | Coin compendium identity mismatch", result);
    }
    if (!result.updated) return;
    const apps = pack?.apps ?? [];
    const windows = Array.isArray(apps) ? apps : apps instanceof Map ? [...apps.values()] : Object.values(apps);
    for (const app of windows) {
      try { Promise.resolve(app?.render?.({force: true})).catch(() => undefined); } catch (_) { /* reopen if needed */ }
    }
    console.info("merp-ui | Coin compendium localization", result);
  },
  onError(error) { console.error("merp-ui | Coin compendium localization failed", error); }
});
