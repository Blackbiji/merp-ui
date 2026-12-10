/** Display-only skill labels for character creation and the Hobby picker.
 * The validated MERP glossary takes precedence over native RMU translations.
 * No Actor data, option value or technical specialization is changed here.
 */
import { loadLanguageSpecializationLabels } from './language-skill-labels.js';
import { loadSharedSkillRegistry, loadSharedSkillCategoryRegistry } from '../skill-registry.js';
import { readablePickerLabel, pickerSkillKey, specializationLabel } from './skill-picker-specializations.js';
import { loreSpecializationLabel } from './lore-selectors.js';
import { loadModuleJson } from './json-loader.js';

const normalize = value => String(value ?? '').normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();
const nativeCache = new Map();
export function nativeRmuLabels(lang) {
  if (!nativeCache.has(lang)) {
    const path = `systems/rmu/lang/${lang}.json`;
    const pending = fetch(globalThis.foundry?.utils?.getRoute?.(path) ?? path).then(async response => {
      if (!response.ok) throw new Error(`RMU labels ${lang}: HTTP ${response.status}`);
      return (await response.json()).RMU ?? {};
    }).catch(error => {nativeCache.delete(lang); throw error;});
    nativeCache.set(lang,pending);
  }
  return nativeCache.get(lang);
}
const STATIC = {
  'Composition & Performance Art':'Composition et Arts de la Scène',
  'Crafting & Vocation':'Artisanat et Vocation',
  'Melee Weapons':'Armes de Mêlée','Ranged Weapons':'Armes à Distance',
  'Shield':'Bouclier','Unarmed':'Combat à Mains Nues','Languages':'Langues',
  'Other Lores':'Autres Connaissances','Base':'Basique','Open':'Ouverte',
  'Closed':'Fermée','Arcane':'Arcanique','Restricted':'Restreinte',
  'Magical Ritual':'Rituel Magique','Own Region':'Propre région',
  'Own':'Région d’origine','Neighboring':'Région voisine',
  'tbd':'À définir'
};
const tables = new Map();
function tidy(value) {
  return String(value ?? '').trim().replace(/^RMU\.(?:SkillCategory|Skill|Skills|Categories|Specializations|TrainingGroup)\./i,'').replace(/\.Name$/i,'');
}
export async function loadCreationLabels(lang, { bilingual = false } = {}) {
  lang = lang === 'fr' ? 'fr' : 'en';
  const cacheKey = `${lang}:${bilingual ? 'bilingual' : 'single'}`;
  if (!tables.has(cacheKey)) {
    const pending = (async () => {
      const [skills,categories,fr,en,languageSpec,spellCatalogue] = await Promise.all([
        loadSharedSkillRegistry(),loadSharedSkillCategoryRegistry(),
        nativeRmuLabels('fr').catch(()=>null),nativeRmuLabels('en').catch(()=>null),
        loadLanguageSpecializationLabels(lang).catch(error => {console.warn('merp-ui | Language labels',error);return ()=>null;}),
        loadModuleJson('data/merp-rmu/native-spell-translations.json',{readOnly:true}).catch(error=>{console.warn('merp-ui | Spell list labels',error);return null;})
      ]);
      const names = new Map(), cats = new Map(), specs = new Map(), general = new Map();
      function add(map,key,f,e=key,aliases=[]) {
        if (!key) return;
        const french = f || e;
        const english = e || key;
        const target = lang === 'fr'
          ? (bilingual && (map === names || map === cats) && french && english && normalize(french) !== normalize(english) ? `${french} (${english})` : french)
          : english;
        if (!target) return;
        for (const alias of [key,f,e,...aliases, f&&e?`${f} (${e})`:null, f&&key?`${f} (${key})`:null]) {
          if (alias) map.set(normalize(alias),target);
        }
      }
      // Only resolve spell-list specializations; keep all persisted values intact.
      const spellNames = new Map();
      const spellSkillNames = new Set(['base','open','closed','restricted','arcane'].flatMap(type=>[type,`${type} spell list`,`${type} spell lists`]));
      function spellLabel(skillName,value) {
        if (!spellSkillNames.has(normalize(skillName))) return null;
        const raw = String(value ?? '').trim();
        const clean = raw.replace(/^RMU\.SpellList\./,'').replace(/\.name$/,'');
        const canonical = spellNames.get(normalize(clean));
        if (!canonical) return null;
        if (lang === 'en') return canonical;
        const i18n = globalThis.game?.i18n;
        const key = `RMU.SpellList.${canonical}.name`;
        const native = i18n?.lang === 'fr' ? i18n.localize(key) : null;
        return native && native !== key && native !== canonical ? native : spellCatalogue?.lists?.[canonical]?.fr?.name ?? canonical;
      }
      for (const [canonical,entry] of Object.entries(spellCatalogue?.lists ?? {})) {
        if (!entry?.fr?.name) continue;
        spellNames.set(normalize(canonical),canonical);
        spellNames.set(normalize(entry.fr.name),canonical);
      }
      function native(map,section) {
        for (const key of new Set([...Object.keys(fr?.[section]??{}),...Object.keys(en?.[section]??{})])) {
          const f=readablePickerLabel(fr?.[section]?.[key],'fr'), e=readablePickerLabel(en?.[section]?.[key],'en')||key;
          add(map,key,f,e);
        }
      }
      native(names,'Skills'); native(cats,'SkillCategory'); native(general,'TrainingGroup'); native(specs,'Specializations');
      for (const [key,f] of Object.entries(STATIC)) add(general,key,f,key==='tbd'?'To be determined':key);
      for (const item of skills.bySkillId.values()) add(names,item.canonicalName,item.name,item.canonicalName,item.aliases);
      for (const item of categories.byCategoryId.values()) add(cats,item.canonicalName,item.name,item.canonicalName,item.aliases);
      // RMU 1.4.103 uses short native names for the language modalities.
      for (const [key,legacy,f] of [['Spoken','Language Spoken','Parlé'],['Written','Language Written','Écrit'],['Signaled','Language Signaled','Gestuel'],['Lip Reading','Language Lip Reading','Lecture labiale']]) {
        const old=skills.byName.get(normalize(legacy));
        add(names,key,readablePickerLabel(fr?.Skills?.[key],'fr')||f,readablePickerLabel(en?.Skills?.[key],'en')||key,[legacy,old?.name,...(old?.aliases??[])]);
      }
      // A few old combined labels are not standalone skills or categories.
      for (const [key,f] of Object.entries(STATIC)) if (['Composition & Performance Art','Crafting & Vocation','Languages','Other Lores'].includes(key)) add(cats,key,f);
      function lookup(map,value) {
        const clean=tidy(value), direct=map.get(normalize(clean));
        if (direct) return direct;
        // Strip an old bilingual suffix only if both parts are known aliases
        // of the same label. Unknown names and free-form text stay untouched.
        const pair=clean.match(/^(.*?)\s+\(([^()]+)\)$/);
        if (pair) {
          const a=map.get(normalize(pair[1])), b=map.get(normalize(pair[2]));
          if (a&&a===b) return a;
        }
        return null;
      }
      const any = value => lookup(cats,value)??lookup(names,value)??lookup(general,value)??lookup(specs,value);
      const skill = value => lookup(names,value)??lookup(general,value)??tidy(value);
      const category = value => lookup(cats,value)??lookup(general,value)??tidy(value);
      function resolveSpec(skillName,value) {
        const cleanSkill = tidy(skillName);
        const pair = cleanSkill.match(/^(.*?)\s+\(([^()]+)\)$/);
        const direct = skills.byName.get(normalize(cleanSkill));
        const left = pair && skills.byName.get(normalize(pair[1]));
        const right = pair && skills.byName.get(normalize(pair[2]));
        const canonical = direct?.canonicalName ?? (left && left === right ? left.canonicalName : cleanSkill);
        const cleanValue = tidy(value);
        return spellLabel(canonical,value)
          ?? languageSpec(skillName,cleanValue)
          ?? loreSpecializationLabel(canonical,cleanValue,lang)
          ?? specializationLabel(pickerSkillKey(skillName) ?? pickerSkillKey(cleanSkill.replace(/\s+\([^()]+\)$/, "")),cleanValue,lang)
          ?? lookup(general,value) ?? lookup(specs,value);
      }
      const spec = (skillName,value) => resolveSpec(skillName,value)??tidy(value);
      function text(value,kind='auto') {
        const original=String(value??''), clean=tidy(original);
        if(!clean)return original;
        const direct = kind==='category'?lookup(cats,clean)??lookup(general,clean):kind==='skill'?lookup(names,clean)??lookup(general,clean):any(clean);
        let label=direct;
        {
          const split=clean.match(/^([^:]+)\s*:\s*(.+)$/);
          if(split) {
            const head=split[1].trim(), tail=split[2].trim();
            if(kind==='category' || (kind==='auto' && lookup(cats,head))) {
              const left=lookup(cats,head)??lookup(general,head);
              const right=lookup(names,tail)??lookup(general,tail)??lookup(cats,tail);
              if(left&&right)label=`${left} : ${right}`;
            } else {
              const left=lookup(names,head)??lookup(general,head);
              if(left)label=`${left} : ${spec(head,tail)}`;
            }
          }
        }
        if(!label)return original;
        return `${original.match(/^\s*/)?.[0]??''}${label}${original.match(/\s*$/)?.[0]??''}`;
      }
      return {skill,category,spec,resolveSpec,text};
    })().catch(error=>{tables.delete(cacheKey);throw error;});
    tables.set(cacheKey,pending);
  }
  return tables.get(cacheKey);
}
