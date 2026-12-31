import { configuredContentLanguage } from "./localization.js";

const watcher = actor => actor?.flags?.["merp-ui"]?.creatureProfile === "silent-watchers";
const french = () => configuredContentLanguage() === "fr";
const keyOf = doc => doc.actorLink && doc.actor?.id ? "actor:"+doc.actor.id : "token:"+doc.id;
let busy = false;

// RMU consumes pending Fear cards by token. Avoid combining a ward with another unresolved Fear test.
function pendingKeys() {
  const keys = new Set();
  for (const msg of game.messages?.contents?.slice(-100) ?? []) {
    const f = msg.flags?.rmu;
    if (f?.applied || !f?.resistEffects?.includes("Fear") || !f.targetData?.tokenId) continue;
    const token = canvas.tokens.get(f.targetData.tokenId)?.document;
    if (token) keys.add(keyOf(token));
  }
  return keys;
}

async function ward() {
  if (!game.user.isGM || busy) return;
  const fr = french();
  const tokens = new Map();
  for (const token of globalThis.canvas?.tokens?.controlled ?? []) {
    const doc = token.document;
    if (doc?.actor && !watcher(doc.actor)) tokens.set(keyOf(doc),doc);
  }
  if (!tokens.size) {
    ui.notifications.warn(fr ? "Sélectionnez les pions qui franchissent la porte." : "Select the tokens passing through the gate.");
    return;
  }
  busy = true;
  try {
    const { askRR } = await import(foundry.utils.getRoute("systems/rmu/module/rmu/chat/render-creature-rr.js"));
    const pending = pendingKeys();
    const targets = [...tokens].filter(([key]) => !pending.has(key)).map(([,doc]) => doc);
    if (targets.length < tokens.size) ui.notifications.warn(fr ?
      "Pions ignorés car un jet de Peur est déjà en attente. Résolvez la carte en cours." :
      "Tokens with a pending Fear roll were skipped. Resolve the outstanding card first.");
    if (!targets.length) return;
    await askRR({
      creature:null, name:fr ? "Cirith Ungol · Barrière des Guetteurs" : "Cirith Ungol · Watchers’ ward",
      resist:"Fear", level:20, tokens:targets,
      narratives:fr ? {
        narrative:"Une volonté hostile vous interdit le passage. Résistez à la peur (niveau 20).",
        success:"Vous franchissez le seuil. Les Guetteurs restent conscients de votre présence.",
        failure:"La terreur vous contraint à fuir la porte."
      } : {
        narrative:"A hostile will bars your way. Resist fear (level 20).",
        success:"You cross the threshold. The Watchers remain aware of your presence.",
        failure:"Terror drives you away from the gate."
      }
    });
  } catch (error) {
    console.error("MERP-ui | Cirith Ungol",error);
    ui.notifications.error(fr ?
      "Vérifiez les cartes déjà envoyées. Pour chaque pion sans carte, demandez un seul jet de Peur de niveau 20 (cible 90 sans modificateur)." :
      "Check cards already sent. For each token without a card, request one level 20 Fear roll (unmodified target 90).");
  } finally { busy = false; }
}

function showWard(app, html) {
  if (!game.user?.isGM || game.system.id !== "rmu") return;
  const doc = app.document ?? app.actor ?? app.object;
  const entry = doc?.documentName === "JournalEntryPage" ? doc.parent : doc;
  if (!watcher(doc) && !(entry?.documentName === "JournalEntry" &&
       (entry.id === "3d77ad199526c3a5" || entry.flags?.["merp-ui"]?.actorUuid?.endsWith?.(".b7aed3111c4d19fe")))) return;
  const root = app.element?.querySelector ? app.element : (html?.[0] ?? html);
  const title = root?.querySelector?.(".window-header .window-title");
  const host = title?.parentElement ?? root?.querySelector?.(".window-content");
  if (!host || host.querySelector("[data-merp-ward]")) return;
  const btn = host.ownerDocument.createElement("button");
  btn.type = "button";
  btn.dataset.merpWard = "20";
  btn.textContent = french() ? "Barrière · 20" : "Ward · 20";
  btn.title = french() ? "Demander un jet de Peur aux pions sélectionnés" : "Request a Fear roll for selected tokens";
  btn.style.cssText = "flex:0 0 auto;width:auto;height:1.55rem;font-size:0.8rem;white-space:nowrap;line-height:1;padding:0 0.45rem;color:inherit";
  btn.addEventListener("click", event => {event.preventDefault();event.stopPropagation();void ward();});
  if (title) title.after(btn); else host.prepend(btn);
}
for (const hook of ["renderApplicationV2","renderActorSheetV2","renderActorSheet","renderJournalSheet","renderJournalEntrySheet"]) Hooks.on(hook,showWard);
