/** Display-only RMU 1.4.x skill labels and help on the actual Actor skills table.
 * Never update Actor Items, data-rmu-* values, native controls or specialization IDs.
 */
import { loadCreationLabels, nativeRmuLabels } from './creation-skill-labels.js';
import { loadSharedSkillRegistry, loadSharedSkillCategoryRegistry, normalizeSkillKey } from '../skill-registry.js';

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const key = value => normalizeSkillKey(clean(value).replace(/\.Name$/i, ''));
const legacyNames = { Spoken:'Language Spoken', Written:'Language Written', Signaled:'Language Signaled', 'Lip Reading':'Language Lip Reading' };
function entryFor(registry, ...candidates) {
  for (const value of candidates) {
    const name = clean(value);
    if (!name) continue;
    const entry = registry.byName.get(key(name)) ?? registry.byName.get(key(legacyNames[name]));
    if (entry) return entry;
    const pair = name.match(/^(.*?)\s+\(([^()]+)\)$/);
    if (pair) {
      const fr = registry.byName.get(key(pair[1])), en = registry.byName.get(key(pair[2]));
      if (fr && fr === en) return fr;
    }
  }
  return null;
}
// Native sections come from the cached RMU language files. Index each section
// once and preserve the original first-in-file priority across competing aliases.
const nativeIndexes = new WeakMap();
function nativeEntry(section, ...candidates) {
  if (!section || typeof section !== 'object') return null;
  let index = nativeIndexes.get(section);
  if (!index) {
    index = new Map();
    for (const [order, [canonical, value]] of Object.entries(section).entries()) {
      const match = { order, value };
      for (const alias of [key(canonical), key(value?.Name)]) {
        if (!index.has(alias)) index.set(alias, match);
      }
    }
    nativeIndexes.set(section, index);
  }
  let first;
  for (const name of candidates) {
    if (!name) continue;
    const match = index.get(key(name));
    if (match && (!first || match.order < first.order)) first = match;
  }
  return first?.value ?? null;
}
// Only replace the label's direct text nodes. Keep em, skill markers and controls.
function labelHolder(element) { return element?.querySelector(':scope > em') ?? element; }
function textNodes(element) { return Array.from(element?.childNodes ?? []).filter(n => n.nodeType === 3); }
function visibleLabel(element) { return clean(textNodes(labelHolder(element)).map(n => n.nodeValue).join(' ')); }
function setLabel(element, value) {
  const holder = labelHolder(element);
  if (!holder || !value || visibleLabel(element) === clean(value)) return;
  const nodes = textNodes(holder);
  const first = nodes.find(n => n.nodeValue.trim());
  if (!first) return;
  first.nodeValue = `${first.nodeValue.match(/^\s*/)?.[0] ?? ''}${value}${first.nodeValue.match(/\s*$/)?.[0] ?? ''}`;
  for (const node of nodes) if (node !== first && node.nodeValue.trim()) node.nodeValue = '';
}
const nativeTips = new WeakMap();
function tooltip(element, label, description, lang) {
  if (!element) return;
  if (!description || typeof description !== 'string') {
    if (element.dataset.merpUiSkillHelp && nativeTips.has(element)) {
      const original = nativeTips.get(element);
      for (const [attribute, value] of Object.entries(original)) {
        if (value === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, value);
      }
      delete element.dataset.merpUiSkillHelp;
    }
    return;
  }
  if (!nativeTips.has(element)) nativeTips.set(element, {
    'data-tooltip': element.getAttribute('data-tooltip'),
    'data-tooltip-direction': element.getAttribute('data-tooltip-direction')
  });
  const doc = element.ownerDocument;
  const box = doc.createElement('div');
  box.className = 'rmu-tooltip merp-ui-skill-help';
  const title = doc.createElement('div');
  title.className = 'tooltip-title';
  title.textContent = label;
  box.append(title);
  const body = doc.createElement('div');
  body.className = 'tooltip-description merp-ui-skill-help-description';
  // The existing MERP French glossary is plain text. Keep native text safe too.
  for (const paragraph of description.trim().split(/\n\s*\n/)) {
    if (!paragraph.trim()) continue;
    const p = doc.createElement('p'); p.textContent = paragraph.replace(/\n/g, ' '); body.append(p);
  }
  box.append(body);
  if (element.dataset.tooltip !== box.outerHTML) element.dataset.tooltip = box.outerHTML;
  if (!element.dataset.tooltipDirection) element.dataset.tooltipDirection = 'RIGHT';
  element.dataset.merpUiSkillHelp = lang;
}
export async function localizeActorSkillRows(root, language) {
  const lang = language === 'fr' ? 'fr' : 'en';
  const [labels, skills, categories, native] = await Promise.all([
    loadCreationLabels(lang, { bilingual: true }), loadSharedSkillRegistry(), loadSharedSkillCategoryRegistry(), nativeRmuLabels(lang).catch(() => ({}))
  ]);
  for (const row of root.querySelectorAll('.rmu-skills-table tr[data-rmu-skill-name]')) {
    const canonical = row.dataset.rmuSkillName;
    const nameEl = row.cells[2]?.querySelector('span[data-tooltip], span') ?? row.cells[2];
    const shown = visibleLabel(nameEl);
    if (!shown) continue;
    const shownEntry = entryFor(skills, shown);
    // Native special combat and arcane names can differ from skill.name: do not
    // replace those with their generic technical name.
    const style = row.matches('.rmu-skill-style-group, .rmu-style-ability');
    const specialName = style || row.dataset.rmuSkillCategory === 'Combat Training';
    const entry = shownEntry ?? (specialName ? null : entryFor(skills, canonical));
    const translated = labels.skill(entry?.canonicalName ?? shown);
    const nextName = translated || shown;
    setLabel(nameEl, nextName);
    if (!specialName || shownEntry) {
      const desc = (lang === 'fr' && entry?.description) || nativeEntry(
        native.Skills, entry?.canonicalName, shown, canonical,
        Object.keys(legacyNames).find(k => legacyNames[k] === entry?.canonicalName)
      )?.Description;
      tooltip(nameEl, nextName, desc, lang);
    }
    // RMU Character and Creature 1.4.103 share the first five columns.
    const specCell = row.cells[4];
    const spec = row.dataset.rmuSkillSpecialization;
    if (!specCell?.classList.contains('rmu-filter-field') || !spec || specCell.querySelector('input, select, button, a, [contenteditable=true]')) continue;
    const specEl = specCell.querySelector(':scope > span') ?? specCell;
    const current = visibleLabel(specEl);
    // Fighting-style descriptive tips stay native.
    if (!current || style) continue;
    // A recognised raw key always wins, even when its translation is identical
    // to that key (Wagon -> Chariot in FR -> Wagon in EN, not Chariot in EN).
    const desired = labels.resolveSpec(entry?.canonicalName ?? canonical, spec);
    if (desired != null) setLabel(specEl, desired);
  }
  for (const row of root.querySelectorAll('.rmu-skills-table tr.rmu-skill-group, .rmu-skills-table tr[data-rmu-skill-group]')) {
    const target = row.cells[2]?.querySelector('span') ?? row.cells[2];
    const shown = visibleLabel(target);
    if (!shown) continue;
    const raw = row.dataset.rmuSkillGroup || row.dataset.rmuCategory || shown;
    const entry = entryFor(categories, raw, shown);
    const helpEntry = entry ?? entryFor(categories, raw.split(":")[0]);
    // Keep any subgroup title (Lore: Languages etc.) rather than flattening it.
    const name = labels.text(raw, 'category');
    const translated = name !== raw || entry ? name : labels.text(shown, 'category');
    setLabel(target, translated);
    const desc = (lang === 'fr' && helpEntry?.description)
      || nativeEntry(native.SkillCategory, helpEntry?.canonicalName, raw, shown)?.Description;
    tooltip(target, translated, desc, lang);
  }
}
