import { loadModuleJson } from './json-loader.js';
import { configuredContentLanguage } from './localization.js';
import { herutanoDisplayMap } from './herutano-sheet-display.js';

// RMU's development dialog is an Application, not a spell-list Item sheet.
// Localize its existing preview only: never add rows or alter ranks, selection,
// UUIDs, input values, CSS eligibility classes, or document data.
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
const normalize = value => clean(value).normalize('NFC').replace(/[’‘]/gu, "'").toLowerCase();
const skip = 'input,textarea,select,button,[contenteditable=true],prose-mirror,script,style';
const pickerTitle = /^(?:Base Spell Lists|Listes de Sorts de Base)$/iu;
const pickerPrompt = /^(?:Choose the spell list to develop\.|Choisissez la liste de sorts à développer\.)/iu;
function textNodes(root) {
  const walker = root.ownerDocument.createTreeWalker(root, 4);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (clean(node.nodeValue) && node.parentElement && !node.parentElement.closest(skip)) nodes.push(node);
  }
  return nodes;
}
function isDevelopmentPicker(root) {
  if (!root?.ownerDocument?.createTreeWalker) return false;
  const title = root.querySelector('.window-header .window-title, .window-title');
  if (clean(title?.textContent)) return pickerTitle.test(clean(title.textContent));
  return textNodes(root).some(n => pickerPrompt.test(clean(n.nodeValue)));
}
function aliases(entry) {
  return [entry.document.name, entry.document.system.name, entry.localizations?.fr?.name, entry.localizations?.en?.name].filter(Boolean).map(normalize);
}

/** Find the right-hand preview by its column labels and closest unique list
 * heading. Do not infer the selected list from the left-hand menu or a rank. */
export function findHerutanoDevelopmentPreview(root, entries) {
  if (!isDevelopmentPicker(root)) return null;
  const nodes = textNodes(root);
  const titleLookup = new Map();
  for (const entry of entries) for (const alias of aliases(entry)) titleLookup.set(alias, entry);
  for (const node of nodes) {
    if (!/^(?:Sort|Spell)$/iu.test(clean(node.nodeValue))) continue;
    for (let scope = node.parentElement; scope && scope !== root; scope = scope.parentElement) {
      const inside = textNodes(scope);
      const labels = new Set(inside.map(n => normalize(n.nodeValue)));
      if (![ ['niv','lvl','level'], ['zone','aoe','area'], ['durée','duration'], ['portée','range'], ['type'] ].every(group => group.some(label => labels.has(label)))) continue;
      const candidates = new Set(inside.map(n => titleLookup.get(normalize(n.nodeValue))).filter(Boolean));
      if (candidates.size > 1) break;
      if (candidates.size === 1) return {scope, entry: [...candidates][0]};
    }
  }
  return null;
}

export function translateHerutanoDevelopmentPreview(root, entries, language) {
  if (language !== 'fr' && language !== 'en') return 0;
  const preview = findHerutanoDevelopmentPreview(root, entries);
  if (!preview) return 0;
  const map = herutanoDisplayMap(preview.entry, language);
  // The same presentation units may be rendered in French before switching
  // back to English; ambiguous equivalent durations use a single display form.
  if (language === 'en') for (const [en,fr] of herutanoDisplayMap(preview.entry,'fr')) {
    if (!map.has(fr) && ['lanceur','soi-même','1 arme','1 attaque','1 min/niv','1 parade','1 round','24 heures','50 pieds','toucher','1 objet','1 machine','1 baguette longue','1 bâton','1 baguette'].includes(fr)) map.set(fr,en);
  }
  let changes=0;
  for (const node of textNodes(preview.scope)) {
    const raw=node.nodeValue, trimmed=raw.trim(), replacement=map.get(trimmed);
    if (replacement === undefined || replacement === trimmed) continue;
    node.nodeValue=raw.replace(trimmed,()=>replacement); changes++;
  }
  return changes;
}

let catalogue;
const watchers = new WeakMap();
function appRoot(app, html) {
  const element=app?.element?.jquery ? app.element[0] : app?.element;
  const part=html?.jquery ? html[0] : html;
  const root=element?.querySelectorAll ? element : part;
  return root?.closest?.('.application, .window-app') ?? root;
}
function schedule(root) {
  if (!isDevelopmentPicker(root)) return;
  let state=watchers.get(root);
  if (!state) {
    state={pending:false}; watchers.set(root,state);
    state.observer=new MutationObserver(()=>schedule(root));
    state.observer.observe(root,{subtree:true,childList:true,characterData:true});
  }
  if (state.pending) return;
  state.pending=true;
  Promise.resolve().then(async()=>{
    catalogue ??= loadModuleJson('data/merp-rmu/non-rmu-spell-lists.json',{readOnly:true})
      .then(data=>data.spellLists.filter(entry=>entry.key.startsWith('herutano-')))
      .catch(error=>{catalogue=null;throw error;});
    const entries=await catalogue;
    if (root.isConnected) translateHerutanoDevelopmentPreview(root,entries,configuredContentLanguage());
  }).catch(error=>console.warn('MERP-UI | Herutano development preview localization',error))
    .finally(()=>{state.pending=false;});
}
if (globalThis.Hooks) {
  const onRender=(app,html)=>{const root=appRoot(app,html); if(root) schedule(root);};
  Hooks.on('renderApplicationV2',onRender);
  Hooks.on('renderApplication',onRender);
}
