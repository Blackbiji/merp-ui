/** Display-only campaign language names, from the reviewed MERP catalogue.
 * Keep RMU specialization strings and world settings intact.
 */
import { loadModuleJson } from './json-loader.js';
const normalize = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const skillNames = new Set(['spoken','written','signaled','signalled','lip reading','language spoken','language written','language signaled','language signalled','language lip reading','parlé','écrit','gestuel','langue des signes','lecture labiale','lecture sur les lèvres']);
export function isLanguageSpecializationSkill(skill) {
  const candidates = typeof skill === 'string' ? [skill] : [skill?.system?.name, skill?.canonicalName, skill?.name, skill?.skillName, skill?.label];
  return candidates.some(value => {
    if (typeof value !== 'string') return false;
    const name = normalize(value.replace(/^RMU\.Skills?\./i, '').replace(/\.Name$/i, ''));
    if (skillNames.has(name)) return true;
    const pair = name.match(/^(.*?)\s+\(([^()]+)\)$/);
    return !!pair && skillNames.has(pair[1]) && skillNames.has(pair[2]);
  });
}
export async function loadLanguageSpecializationLabels(lang) {
  const data = await loadModuleJson('data/merp-rmu/khazad.json', {readOnly:true});
  const names = data.metadata?.languageDisplayNames ?? {};
  const target = lang === 'fr' ? 'fr' : 'en';
  const keys = new Set([...Object.keys(names.fr ?? {}), ...Object.keys(names.en ?? {})]);
  // Preserve the exact canonical spelling for an already canonical key.
  // Resolve the two historical Adúnaic spellings to the one actually used by
  // starting cultures when starting from an ambiguous translated name.
  const preferred = new Set();
  for (const entry of data.items ?? []) {
    if (entry.document?.type !== 'culture') continue;
    for (const l of entry.document.flags?.['merp-ui']?.languages?.starting ?? []) preferred.add(l.name);
  }
  const direct = new Map(), aliases = new Map();
  for (const key of keys) {
    const label = names[target]?.[key] ?? key;
    direct.set(normalize(key),label);
    for (const alias of [names.fr?.[key], names.en?.[key]]) {
      if (!alias) continue;
      const k = normalize(alias), previous = aliases.get(k);
      if (!previous || (preferred.has(key) && !preferred.has(previous.key))) aliases.set(k,{key,label});
    }
  }
  return (skill, value) => {
    if (!isLanguageSpecializationSkill(skill)) return null;
    const k = normalize(String(value ?? '').replace(/^RMU\.Specializations\./i,''));
    return direct.get(k) ?? aliases.get(k)?.label ?? null;
  };
}
