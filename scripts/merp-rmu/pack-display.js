import { configuredContentLanguage } from "./localization.js";
import { localizedCompendiumLabel } from "./compendium-content.js";
const prefix = "merp-ui.";
const trio = ["merp-ui-creatures", "merp-ui-bestiary", "merp-ui-lore"].map(x=>prefix+x);
// Grey items and languages, blue references, green creatures.
const groups = [
  ["races","cultures","professions","skills","talents-flaws","spell-lists",
    "herbs","coins","languages"].map(x=>prefix+"merp-rmu-"+x),
  [prefix+"merp-rmu-rules",prefix+"merp-ui-links"],
  trio
];
const ordered=groups.flat();
const groupIndex=new Map(groups.flatMap((ids,index)=>ids.map(id=>[id,index])));
export const packIds = new Set(ordered);
function title(id, lang) {
  if (id===prefix+"merp-ui-links") return lang==="fr"?"Liens utiles":"Useful Links";
  if (id===prefix+"merp-ui-bestiary") return lang==="fr"?"Encyclopédie des créatures":"Creature Encyclopaedia";
  const name=localizedCompendiumLabel(id.slice(prefix.length),lang) || game.packs.get(id)?.metadata?.label || id;
  return name.replace(/^MERP-(?:ui|rmu)\s*[—–-]\s*/i,"").trim();
}

const sources = new Map([
  [prefix+"merp-rmu-languages",prefix+"merp-rmu-skills"],
  [prefix+"merp-ui-links",prefix+"merp-rmu-rules"],
  ...trio.slice(1).map(id=>[id,trio[0]])
]);

function banner() {
  const images=new Map();
  for (const [id,source] of sources) {
    const img=game.packs?.get(source)?.banner;
    if (typeof img!=="string" || !img) continue;
    images.set(id,img);
    const pack=game.packs.get(id);
    if (!pack || pack.banner===img) continue;
    try { pack.metadata.banner=img; } catch { /* use the rendered image below */ }
  }
  return images;
}

function display(app,html) {
  const element=app?.element ?? html;
  const root=element?.querySelectorAll ? element : element?.[0];
  if (!root?.querySelectorAll) return;
  const images=banner();
  const lang=configuredContentLanguage()==="fr"?"fr":"en";
  const collator=new Intl.Collator(lang,{sensitivity:"base",numeric:true});
  const labels=new Map(ordered.map(id=>[id,title(id,lang)]));
  const lists=new Map();
  for (const node of root.querySelectorAll("[data-pack], [data-entry-id], [data-collection], [data-document-id]")) {
    const id=[node.dataset.pack,node.dataset.entryId,node.dataset.collection,node.dataset.documentId].find(x=>packIds.has(x));
    if (!id) continue;
    const row=node.closest("li.compendium, li.directory-item, .directory-item.compendium, li[data-entry-id], li[data-pack]") ?? node;
    const parent=row.parentElement;
    if (!parent || !root.contains(parent) || row.classList.contains("folder")) continue;
    if (!lists.has(parent)) lists.set(parent,new Map());
    lists.get(parent).set(row,id);
    const img=images.get(id);
    if (img) {
      const image=row.querySelector("img.banner, img.thumbnail, img.compendium-banner, img[data-src]:not(.icon), img[src*=banner]");
      if (image) {
        if (image.hasAttribute("data-src")) image.dataset.src=img;
        if (image.getAttribute("src")!==img) image.setAttribute("src",img);
      } else {
        const surface=row.querySelector(".banner,.compendium-banner") ?? row;
        surface.style.backgroundImage="url("+JSON.stringify(img)+")";
        surface.style.backgroundSize="cover";
        surface.style.backgroundPosition="center";
      }
    }
  }
  for (const [parent,rows] of lists) {
    const current=Array.from(parent.children).filter(row=>rows.has(row));
    const sorted=current.slice().sort((a,b)=>{
      const left=rows.get(a),right=rows.get(b);
      return groupIndex.get(left)-groupIndex.get(right)
        || collator.compare(labels.get(left),labels.get(right));
    });
    if (sorted.every((row,i)=>row===current[i])) continue;
    // Keep other modules, folder headers, filters and native event handlers in place.
    const slots=current.map(row=>{
      const slot=row.ownerDocument.createComment("merp-ui");
      row.replaceWith(slot);
      return slot;
    });
    slots.forEach((slot,i)=>slot.replaceWith(sorted[i]));
  }
}

Hooks.once("setup",banner);
Hooks.once("ready",()=>display(ui.compendium));
Hooks.on("renderCompendiumDirectory",display);
Hooks.on("renderApplicationV2",(app,html)=>{
  if (app===ui.compendium || app?.constructor?.name==="CompendiumDirectory") display(app,html);
});

Hooks.on("updateSetting",s=>{
  if(s.key==="merp-ui.contentLanguage") queueMicrotask(()=>display(ui.compendium));
});
